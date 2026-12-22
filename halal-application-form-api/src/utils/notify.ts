import mongoose from "mongoose";
import ApplicantNotificationModel from "../models/applicant-notification.model";
import NotificationLogModel, { INotificationLog } from "../models/notification-log.model";
import NotificationTemplateModel, {
  INotificationTemplate,
} from "../models/notification-template.model";
import RequestModel from "../models/request.model";
import { normalizePhone, postSms, smsReady } from "./sms";

// The notification service: finds the templates an event or a logged workflow
// action calls for, fills in their text, and sends it by the channels the admin
// switched on. It never throws: a notification must not fail the action that
// caused it.

// The words an admin may put in a message as {{name}}.
export const PLACEHOLDERS: Record<string, string> = {
  single_id: "Request number",
  applicant_name: "Applicant's name",
  business_name: "Business name",
  amount: "Amount",
  currency: "Currency",
  fee: "Fee (application, re-audit or certificate)",
  bank: "Bank",
  receipt_no: "Receipt number",
  certificate_no: "Certificate number (certificate approval)",
  reason: "Reason or note from the officer",
  link: "Link to the request page in the applicant app",
  receipt_link: "Link to the receipt (payment notifications)",
};

export const SAMPLE_VARS: Record<string, string> = {
  single_id: "HAL-REQ-2026-0001",
  applicant_name: "Sok Dara",
  business_name: "Golden Rice Co.",
  amount: "1,060,000",
  currency: "KHR",
  fee: "application fee",
  bank: "ABA",
  receipt_no: "HAL-RCP-2026-0001",
  certificate_no: "HC-2026-0001",
  reason: "Please add the missing document.",
  link: "https://halal.example/en/applications/6b0000000000000000000001",
  receipt_link: "https://halal.example/en/payments/6b0000000000000000000002/receipt",
};

// Unknown words are left out, so a typo never shows "{{...}}" to an applicant.
export const render = (text: string, vars: Record<string, string>) =>
  text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_m, key: string) => vars[key] ?? "");

// Where the applicant app is (the same address the banks send the payer back to).
const appOrigin = () =>
  (
    process.env.NOTIFICATION_LINK_BASE_URL ||
    process.env.PAYMENT_RETURN_BASE_URL ||
    "http://localhost:3001"
  ).replace(/\/$/, "");

type Lang = "en" | "km";
// The links of a message, in the language it is written in.
const withLinks = (
  vars: Record<string, string>,
  lang: Lang,
  requestId: unknown,
  paymentId: unknown,
) => ({
  ...vars,
  link: `${appOrigin()}/${lang}/applications/${String(requestId)}`,
  receipt_link: paymentId ? `${appOrigin()}/${lang}/payments/${String(paymentId)}/receipt` : "",
});

type Send = { template: INotificationTemplate; requestId: unknown; data: Record<string, unknown> };

const money = (value: unknown) =>
  typeof value === "number" ? Math.round(value).toLocaleString("en-US") : String(value ?? "");

export async function varsFor(requestId: unknown, data: Record<string, unknown>) {
  const request = await RequestModel.findById(requestId)
    .select("applicant single_id name_en name_kh payment_amount payment_currency")
    .populate("applicant", "first_name_en last_name_en first_name_kh last_name_kh mobile_phone")
    .lean();
  if (!request) return null;
  const who = request.applicant as unknown as {
    _id: mongoose.Types.ObjectId;
    first_name_en?: string;
    last_name_en?: string;
    mobile_phone?: string | null;
  } | null;
  const vars: Record<string, string> = {
    single_id: request.single_id,
    applicant_name: [who?.first_name_en, who?.last_name_en].filter(Boolean).join(" "),
    business_name: request.name_en || request.name_kh || "",
    amount: money(data.amount ?? request.payment_amount),
    currency: String(data.currency ?? request.payment_currency ?? ""),
    fee: String(data.fee ?? ""),
    bank: String(data.bank ?? ""),
    receipt_no: String(data.receipt_no ?? ""),
    certificate_no: String(data.certificate_no ?? ""),
    reason: String(data.reason ?? ""),
    link: "",
    receipt_link: "",
  };
  return { request, applicant: who, vars };
}

async function record(entry: Partial<INotificationLog> & Pick<INotificationLog, "template">) {
  try {
    await NotificationLogModel.create(entry);
  } catch (error) {
    console.error("[notify] log:", (error as Error).message);
  }
}

// Sends one template to the applicant of one request.
async function deliver({ template, requestId, data }: Send): Promise<void> {
  const found = await varsFor(requestId, data);
  if (!found?.applicant) return;
  const { request, applicant, vars } = found;
  const base = {
    template: template.key,
    applicant: applicant._id,
    request: request._id as mongoose.Types.ObjectId,
    single_id: request.single_id,
  };
  const paymentId = data.payment_id;
  const en = withLinks(vars, "en", request._id, paymentId);
  const km = {
    ...withLinks(vars, "km", request._id, paymentId),
    // The Khmer text writes the certificate number in Khmer digits.
    certificate_no: String(data.certificate_no_km ?? vars.certificate_no),
  };
  const title_en = render(template.title_en, en);
  const title_km = render(template.title_km || template.title_en, km);
  const message_en = render(template.message_en, en);
  const message_km = render(template.message_km || template.message_en, km);

  if (template.channels.in_app) {
    try {
      await ApplicantNotificationModel.create({
        applicant: applicant._id,
        type: "CUSTOM",
        request: request._id,
        data: { single_id: request.single_id },
        template: template.key,
        title_en,
        title_km,
        message_en,
        message_km,
      });
      await record({
        ...base,
        channel: "IN_APP",
        status: "SENT",
        title: title_en,
        message: message_en,
      });
    } catch (error) {
      await record({
        ...base,
        channel: "IN_APP",
        status: "FAILED",
        title: title_en,
        message: message_en,
        error: (error as Error).message,
      });
    }
  }

  if (template.channels.sms) {
    // Khmer when there is Khmer text to send, with the link in Khmer too.
    const khmer = !!(template.sms_km || (!template.sms_en && template.message_km));
    const text = render(
      template.sms_km || template.sms_en || template.message_km || template.message_en,
      khmer ? km : en,
    );
    const phone = normalizePhone(applicant.mobile_phone);
    if (!phone || !smsReady()) {
      await record({
        ...base,
        channel: "SMS",
        status: "SKIPPED",
        message: text,
        phone: phone ?? applicant.mobile_phone ?? null,
        error: !phone ? "The applicant has no valid phone number." : "SMS is not set up.",
      });
    } else {
      try {
        await postSms(phone, text);
        await record({ ...base, channel: "SMS", status: "SENT", message: text, phone });
      } catch (error) {
        await record({
          ...base,
          channel: "SMS",
          status: "FAILED",
          message: text,
          phone,
          error: (error as Error).message,
        });
      }
    }
  }
}

async function fire(
  kind: "EVENT" | "TRACKING",
  value: string,
  requestId: unknown,
  data: Record<string, unknown>,
) {
  try {
    const templates = await NotificationTemplateModel.find({
      "trigger.kind": kind,
      "trigger.value": value,
      enabled: true,
    }).lean();
    for (const template of templates) await deliver({ template, requestId, data });
  } catch (error) {
    console.error(`[notify] ${kind} ${value}:`, (error as Error).message);
  }
}

// Something the code reports, e.g. "PAYMENT_PAID".
export const fireEvent = (key: string, requestId: unknown, data: Record<string, unknown> = {}) =>
  fire("EVENT", key, requestId, data);

// A workflow action logged on a request, e.g. "APPROVE".
export const fireTracking = (
  status: string,
  requestId: unknown,
  data: Record<string, unknown> = {},
) => fire("TRACKING", status, requestId, data);

// An admin sends a template by hand to the applicants of some requests.
export async function sendManual(
  template: INotificationTemplate,
  requestIds: unknown[],
  data: Record<string, unknown> = {},
) {
  for (const requestId of requestIds) {
    try {
      await deliver({ template, requestId, data });
    } catch (error) {
      console.error(`[notify] manual ${template.key}:`, (error as Error).message);
    }
  }
}

// The events and messages that ship with the system. Added once if missing; the
// admin edits them afterwards and a restart never overwrites that.
type Default = Pick<
  INotificationTemplate,
  | "key"
  | "category"
  | "name"
  | "description"
  | "trigger"
  | "channels"
  | "title_en"
  | "title_km"
  | "message_en"
  | "message_km"
> &
  Partial<Pick<INotificationTemplate, "sms_en" | "sms_km">>;

const DEFAULTS: Default[] = [
  {
    key: "REQUEST_APPROVED",
    category: "Application",
    name: "Application approved: pay the fee",
    description: "The reviewer approved the application. It now waits for the fee.",
    trigger: { kind: "TRACKING", value: "APPROVE" },
    channels: { in_app: true, sms: true },
    title_en: "Application approved",
    title_km: "សំណើត្រូវបានអនុម័ត",
    message_en:
      "Your application {{single_id}} was approved. Please pay the fee of {{amount}} {{currency}} to continue. {{link}}",
    message_km:
      "សំណើ {{single_id}} របស់អ្នកត្រូវបានអនុម័ត។ សូមបង់ថ្លៃសេវា {{amount}} {{currency}} ដើម្បីបន្ត។ {{link}}",
  },
  {
    key: "REQUEST_REJECTED",
    category: "Application",
    name: "Application rejected",
    description: "The application was rejected.",
    trigger: { kind: "TRACKING", value: "REJECT" },
    channels: { in_app: true, sms: true },
    title_en: "Application rejected",
    title_km: "សំណើត្រូវបានបដិសេធ",
    message_en: "Your application {{single_id}} was rejected. {{reason}}",
    message_km: "សំណើ {{single_id}} របស់អ្នកត្រូវបានបដិសេធ។ {{reason}}",
  },
  {
    key: "RE_AUDIT_REQUIRED",
    category: "Expert review",
    name: "Re-audit needed: pay the fee",
    description: "The Halal Expert asked for another audit.",
    trigger: { kind: "TRACKING", value: "RE_AUDIT" },
    channels: { in_app: true, sms: false },
    title_en: "Re-audit needed",
    title_km: "ត្រូវការសវនកម្មម្តងទៀត",
    message_en: "Your request {{single_id}} needs another audit. Please pay the re-audit fee.",
    message_km: "សំណើ {{single_id}} របស់អ្នកត្រូវការសវនកម្មម្តងទៀត។ សូមបង់ថ្លៃសវនកម្មឡើងវិញ។",
  },
  {
    key: "CERTIFICATE_ISSUED",
    category: "Expert review",
    name: "Halal Expert approved: pay the certificate fee",
    description: "The Halal Expert gave the final approval.",
    trigger: { kind: "TRACKING", value: "EXPERT_APPROVE" },
    channels: { in_app: true, sms: true },
    title_en: "Halal Expert approved",
    title_km: "អ្នកជំនាញហាឡាលបានអនុម័ត",
    message_en:
      "The Halal Expert approved {{single_id}}. Please pay the certificate fee to receive your certificate.",
    message_km:
      "អ្នកជំនាញហាឡាលបានអនុម័តសំណើ {{single_id}}។ សូមបង់ថ្លៃវិញ្ញាបនបត្រ ដើម្បីទទួលវិញ្ញាបនបត្រ។",
  },
  {
    key: "PAYMENT_PAID",
    category: "Payment",
    name: "Payment received",
    description: "The bank confirmed a payment.",
    trigger: { kind: "EVENT", value: "PAYMENT_PAID" },
    channels: { in_app: true, sms: true },
    title_en: "Payment received",
    title_km: "បានទទួលការទូទាត់",
    message_en:
      "We received your payment of {{amount}} {{currency}} for {{single_id}} through {{bank}}. Receipt {{receipt_no}}: {{receipt_link}}",
    message_km:
      "យើងបានទទួលការទូទាត់ {{amount}} {{currency}} សម្រាប់ {{single_id}} តាម {{bank}}។ បង្កាន់ដៃ {{receipt_no}}៖ {{receipt_link}}",
  },
  {
    key: "PAYMENT_FAILED",
    category: "Payment",
    name: "Payment failed",
    description: "The bank declined or cancelled the payment.",
    trigger: { kind: "EVENT", value: "PAYMENT_FAILED" },
    channels: { in_app: true, sms: false },
    title_en: "Payment failed",
    title_km: "ការទូទាត់បរាជ័យ",
    message_en: "Your payment for {{single_id}} did not go through. Please try again.",
    message_km: "ការទូទាត់របស់អ្នកសម្រាប់ {{single_id}} មិនបានជោគជ័យទេ។ សូមព្យាយាមម្តងទៀត។",
  },
  {
    key: "PAYMENT_EXPIRED",
    category: "Payment",
    name: "Payment expired",
    description: "The payer did not pay in time.",
    trigger: { kind: "EVENT", value: "PAYMENT_EXPIRED" },
    channels: { in_app: true, sms: false },
    title_en: "Payment expired",
    title_km: "ការទូទាត់ផុតកំណត់",
    message_en: "The payment for {{single_id}} expired before it was made. Please pay again.",
    message_km: "ការទូទាត់សម្រាប់ {{single_id}} បានផុតកំណត់មុនពេលបង់។ សូមបង់ម្តងទៀត។",
  },
  {
    key: "PAYMENT_UNDER_REVIEW",
    category: "Payment",
    name: "Payment under review",
    description: "A payment is held for a person to check (amount mismatch or paid twice).",
    trigger: { kind: "EVENT", value: "PAYMENT_UNDER_REVIEW" },
    channels: { in_app: true, sms: false },
    title_en: "Payment under review",
    title_km: "ការទូទាត់កំពុងត្រូវបានពិនិត្យ",
    message_en:
      "Your payment for {{single_id}} is being checked by our team. We will tell you the result.",
    message_km:
      "ការទូទាត់របស់អ្នកសម្រាប់ {{single_id}} កំពុងត្រូវបានក្រុមការងារពិនិត្យ។ យើងនឹងជូនដំណឹងលទ្ធផល។",
  },
  {
    key: "CERTIFICATE_OKNHA_APPROVED",
    category: "Certificate",
    name: "Certificate: Oknha approved",
    description:
      "The President of HICIRAC (Oknha Expert) approved the certificate. It now waits for the Minister (Cabinet).",
    trigger: { kind: "EVENT", value: "CERTIFICATE_OKNHA_APPROVED" },
    channels: { in_app: true, sms: false },
    title_en: "Certificate approved by the President of HICIRAC",
    title_km: "វិញ្ញាបនបត្របានអនុម័តដោយប្រធាន HICIRAC",
    message_en:
      "The President of HICIRAC approved the certificate for {{single_id}}. It now waits for the final approval of the Minister. {{link}}",
    message_km:
      "ប្រធាន HICIRAC បានអនុម័តវិញ្ញាបនបត្រសម្រាប់ {{single_id}}។ ឥឡូវកំពុងរង់ចាំការអនុម័តចុងក្រោយពីរដ្ឋមន្ត្រី។ {{link}}",
  },
  {
    key: "CERTIFICATE_APPROVED",
    category: "Certificate",
    name: "Certificate: Cabinet approved (final)",
    description:
      "The Minister of Commerce (Cabinet) gave the final approval: the halal certificate is ready.",
    trigger: { kind: "EVENT", value: "CERTIFICATE_APPROVED" },
    channels: { in_app: true, sms: true },
    title_en: "Your halal certificate is approved",
    title_km: "វិញ្ញាបនបត្រហាឡាលរបស់អ្នកត្រូវបានអនុម័ត",
    message_en:
      "Your halal certificate {{certificate_no}} for {{single_id}} was approved. You can view and download it now. {{link}}",
    message_km:
      "វិញ្ញាបនបត្រហាឡាល {{certificate_no}} សម្រាប់ {{single_id}} ត្រូវបានអនុម័ត។ អ្នកអាចមើល និងទាញយកបានឥឡូវនេះ។ {{link}}",
  },
];

export async function ensureNotificationTemplates() {
  try {
    for (const item of DEFAULTS) {
      await NotificationTemplateModel.updateOne(
        { key: item.key },
        { $setOnInsert: { ...item, system: true, enabled: true, sms_en: "", sms_km: "" } },
        { upsert: true },
      );
    }
  } catch (error) {
    console.error("[notify] default templates:", (error as Error).message);
  }
}
