import { Request, Response } from "express";
import { FilterQuery } from "mongoose";
import NotificationLogModel, {
  INotificationLog,
  LOG_CHANNELS,
  LOG_STATUSES,
} from "../../models/notification-log.model";
import NotificationTemplateModel, {
  INotificationTemplate,
  TRIGGER_KINDS,
} from "../../models/notification-template.model";
import RequestModel from "../../models/request.model";
import CommonUtil from "../../utils/common";
import { TRACKING_STATUS } from "../../utils/constants";
import { CATEGORIES, STARTERS } from "../../utils/notification-starters";
import { PLACEHOLDERS, render, SAMPLE_VARS, sendManual } from "../../utils/notify";
import { pageOf } from "../../utils/paging";
import { normalizePhone, postSms, smsReady } from "../../utils/sms";

// What an admin sets up here (admin only): the applicant's notifications, their
// text, channels and triggers. See utils/notify.ts.

// Events the code reports; an admin can attach a new message to any of them.
export const SYSTEM_EVENTS: Record<string, string> = {
  PAYMENT_PAID: "A bank payment was confirmed",
  PAYMENT_FAILED: "A bank payment was declined or cancelled",
  PAYMENT_EXPIRED: "A bank payment ran out of time",
  PAYMENT_UNDER_REVIEW: "A payment was held for a person to check",
  CERTIFICATE_OKNHA_APPROVED: "The Oknha Expert approved the certificate",
  CERTIFICATE_APPROVED: "The Cabinet gave the final certificate approval",
};

// Workflow actions the timeline logs on a request (not the retired audit ones).
export const TRACKING_ACTIONS = [
  "SUBMIT",
  "REVIEW",
  "ALLOCATE",
  "ASSIGN",
  "RETURN",
  "REJECT",
  "APPROVE",
  "CONFIRM_PAYMENT",
  "CERTIFICATE_PAYMENT",
  "EXPERT_APPROVE",
  "RE_AUDIT",
  "PAYMENT_CANCEL",
  "AMENDMENT_ONSITE_AUDIT",
  "AMENDMENT_PASS_ONSITE_AUDIT",
  "AMENDMENT_FAIL_ONSITE_AUDIT",
  "AMENDMENT_RE_ONSITE_AUDIT",
].filter((status) => (Object.values(TRACKING_STATUS) as string[]).includes(status));

const text = (value: unknown, max = 2000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

// The fields an admin may set, validated.
function fieldsOf(body: Record<string, unknown>) {
  const channels = (body.channels ?? {}) as Record<string, unknown>;
  return {
    name: text(body.name, 120),
    category: text(body.category, 40) || "General",
    description: text(body.description, 300),
    enabled: body.enabled !== false,
    channels: { in_app: channels.in_app !== false, sms: channels.sms === true },
    title_en: text(body.title_en, 150),
    title_km: text(body.title_km, 150),
    message_en: text(body.message_en),
    message_km: text(body.message_km),
    sms_en: text(body.sms_en, 480),
    sms_km: text(body.sms_km, 480),
  };
}

const missing = (f: ReturnType<typeof fieldsOf>) =>
  !f.name
    ? "A name is required."
    : !f.title_en || !f.message_en
      ? "The English title and message are required."
      : null;

export const meta = (_req: Request, res: Response) =>
  CommonUtil.success(res, "Success", {
    placeholders: PLACEHOLDERS,
    sample: SAMPLE_VARS,
    events: SYSTEM_EVENTS,
    tracking: TRACKING_ACTIONS,
    sms_ready: smsReady(),
    categories: CATEGORIES,
    starters: STARTERS,
  });

export const list = async (_req: Request, res: Response) => {
  try {
    const templates = await NotificationTemplateModel.find().sort({ system: -1, name: 1 }).lean();
    return CommonUtil.success(res, "Success", { templates });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const get = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOne({ key: req.params.key }).lean();
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    return CommonUtil.success(res, "Success", template);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

const keyOf = (value: unknown) =>
  text(value, 60)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

function triggerOf(body: Record<string, unknown>): INotificationTemplate["trigger"] | string {
  const raw = (body.trigger ?? {}) as Record<string, unknown>;
  const kind = String(raw.kind);
  if (!(TRIGGER_KINDS as readonly string[]).includes(kind)) return "Choose when it is sent.";
  const value = text(raw.value, 80);
  if (kind === "EVENT" && !SYSTEM_EVENTS[value]) return "Choose an event.";
  if (kind === "TRACKING" && !TRACKING_ACTIONS.includes(value)) return "Choose a workflow action.";
  return {
    kind: kind as INotificationTemplate["trigger"]["kind"],
    value: kind === "MANUAL" ? null : value,
  };
}

// A new notification the admin invents: when an event happens, when a workflow
// action is logged, or only when sent by hand.
export const create = async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fields = fieldsOf(body);
    const problem = missing(fields);
    if (problem) return CommonUtil.fail(res, -1, problem);
    const key = keyOf(body.key || fields.name);
    if (!key) return CommonUtil.fail(res, -1, "A key is required.");
    const trigger = triggerOf(body);
    if (typeof trigger === "string") return CommonUtil.fail(res, -1, trigger);
    if (await NotificationTemplateModel.exists({ key })) {
      return CommonUtil.fail(res, -1, "A notification with this key already exists.");
    }
    const created = await NotificationTemplateModel.create({
      ...fields,
      key,
      system: false,
      trigger,
      updated_by: req.loginUser?.email ?? null,
    });
    return CommonUtil.success(res, "Created", created);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOne({ key: req.params.key });
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fields = fieldsOf(body);
    const problem = missing(fields);
    if (problem) return CommonUtil.fail(res, -1, problem);
    template.set({ ...fields, updated_by: req.loginUser?.email ?? null });
    // What starts a system notification is fixed; a custom one can be changed.
    if (!template.system && body.trigger) {
      const trigger = triggerOf(body);
      if (typeof trigger === "string") return CommonUtil.fail(res, -1, trigger);
      template.trigger = trigger;
    }
    await template.save();
    return CommonUtil.success(res, "Saved", template);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const toggle = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOneAndUpdate(
      { key: req.params.key },
      { $set: { enabled: req.body?.enabled === true, updated_by: req.loginUser?.email ?? null } },
      { new: true },
    );
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    return CommonUtil.success(res, "Saved", template);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOne({ key: req.params.key });
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    if (template.system) {
      return CommonUtil.fail(res, -1, "A built-in notification can be switched off, not deleted.");
    }
    await template.deleteOne();
    return CommonUtil.success(res, "Deleted", {});
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The text as the applicant would read it, with sample words.
export const preview = (req: Request, res: Response) => {
  const f = fieldsOf((req.body ?? {}) as Record<string, unknown>);
  return CommonUtil.success(res, "Success", {
    in_app: {
      en: { title: render(f.title_en, SAMPLE_VARS), message: render(f.message_en, SAMPLE_VARS) },
      km: {
        title: render(f.title_km || f.title_en, SAMPLE_VARS),
        message: render(f.message_km || f.message_en, SAMPLE_VARS),
      },
    },
    sms: render(f.sms_km || f.sms_en || f.message_km || f.message_en, SAMPLE_VARS),
  });
};

// Sends the text message to one phone, to see how it reads.
export const sendTest = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOne({ key: req.params.key }).lean();
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return CommonUtil.fail(res, -1, "Enter a valid phone number.");
    if (!smsReady()) return CommonUtil.fail(res, -1, "SMS is not set up on this server.");
    const message = render(
      template.sms_km || template.sms_en || template.message_km || template.message_en,
      SAMPLE_VARS,
    );
    await postSms(phone, `[TEST] ${message}`);
    return CommonUtil.success(res, "Sent", { phone });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Sends a notification by hand to the applicants of the given request numbers.
export const sendNow = async (req: Request, res: Response) => {
  try {
    const template = await NotificationTemplateModel.findOne({ key: req.params.key }).lean();
    if (!template) return CommonUtil.fail(res, 0, "Notification not found");
    const numbers: string[] = (Array.isArray(req.body?.requests) ? req.body.requests : [])
      .map((n: unknown) => text(n, 40))
      .filter(Boolean)
      .slice(0, 200);
    if (numbers.length === 0) return CommonUtil.fail(res, -1, "Enter at least one request number.");
    const requests = await RequestModel.find({ single_id: { $in: numbers } })
      .select("_id single_id")
      .lean();
    await sendManual(
      template,
      requests.map((r) => r._id),
      { reason: text(req.body?.note, 300) },
    );
    const found = new Set(requests.map((r) => r.single_id));
    return CommonUtil.success(res, "Sent", {
      sent: requests.length,
      not_found: numbers.filter((n) => !found.has(n)),
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// What was sent, newest first.
// ?template= ?channel= ?status= ?request= ?from= ?to= (dates, Phnom Penh time)
export const logs = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = pageOf(req, 30);
    const { query } = req;
    const condition: FilterQuery<INotificationLog> = {};
    if (text(query.template)) condition.template = text(query.template);
    if (LOG_CHANNELS.some((c) => c === query.channel)) condition.channel = query.channel as never;
    if (LOG_STATUSES.some((s) => s === query.status)) condition.status = query.status as never;
    if (text(query.request)) condition.single_id = text(query.request);
    const day = (value: unknown, end = false) => {
      const date = new Date(`${text(value)}T${end ? "23:59:59.999" : "00:00:00"}+07:00`);
      return Number.isNaN(date.getTime()) ? undefined : date;
    };
    const from = day(query.from);
    const to = day(query.to, true);
    if (from || to) {
      condition.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    }
    const [rows, total] = await Promise.all([
      NotificationLogModel.find(condition)
        .populate("applicant", "first_name_en last_name_en email")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      NotificationLogModel.countDocuments(condition),
    ]);
    return CommonUtil.success(res, "Success", { logs: rows, total, page, limit });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
