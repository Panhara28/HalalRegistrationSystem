import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../src/app";
import ApplicantNotificationModel from "../../src/models/applicant-notification.model";
import NotificationLogModel from "../../src/models/notification-log.model";
import NotificationTemplateModel from "../../src/models/notification-template.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import { APP_STATUS, ROLES } from "../../src/utils/constants";
import { ensureNotificationTemplates, fireEvent, render } from "../../src/utils/notify";
import {
  SYSTEM_EVENTS,
  TRACKING_ACTIONS,
} from "../../src/controllers/notifications/notification-template.controller";
import { CATEGORIES, STARTERS } from "../../src/utils/notification-starters";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

let admin: Awaited<ReturnType<typeof createUser>>;
let applicant: Awaited<ReturnType<typeof createApplicant>>;
let texts: { phone: string; text: string }[];

beforeEach(async () => {
  await seedDefaultRoles();
  admin = await createUser(ROLES.ADMIN);
  applicant = await createApplicant();
  texts = [];
  vi.stubEnv("NOMSA_API_KEY", "key");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { recipient: string; body: string };
    texts.push({ phone: body.recipient, text: body.body });
    return Response.json({ ok: true });
  });
  await ensureNotificationTemplates();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const api = (
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  token = admin.token,
) => request(app)[method](`/v1/admin${path}`).set(bearer(token));

const due = () =>
  createRequest({
    applicant: applicant.applicant._id,
    status: APP_STATUS.REVIEWING,
    payment_amount: 1060000,
    payment_currency: "KHR",
  });

describe("notification templates", () => {
  it("fills in {{words}} and leaves unknown ones out", () => {
    expect(render("Hi {{name}} {{single_id}} {{nope}}!", { name: "Dara", single_id: "R1" })).toBe(
      "Hi Dara R1 !",
    );
  });

  it("ships the defaults once and never overwrites an admin's edit", async () => {
    await NotificationTemplateModel.updateOne(
      { key: "PAYMENT_PAID" },
      { $set: { title_en: "Mine" } },
    );
    await ensureNotificationTemplates();
    expect((await NotificationTemplateModel.findOne({ key: "PAYMENT_PAID" }))!.title_en).toBe(
      "Mine",
    );
    expect(await NotificationTemplateModel.countDocuments({ key: "REQUEST_APPROVED" })).toBe(1);
  });

  it("tells the applicant in-app and by SMS when a logged action calls for it", async () => {
    await ApplicantModelPhone();
    const record = await due();
    await RequestTrackingModel.create({ ref_id: record._id, status: "APPROVE", description: "ok" });
    await vi.waitFor(async () =>
      expect(
        await ApplicantNotificationModel.countDocuments({ template: "REQUEST_APPROVED" }),
      ).toBe(1),
    );
    const bell = await ApplicantNotificationModel.findOne({ template: "REQUEST_APPROVED" });
    expect(bell!.message_en).toContain(record.single_id);
    expect(bell!.message_en).toContain("1,060,000");
    expect(bell!.message_en).toContain(`/en/applications/${record._id}`);
    expect(bell!.message_km).toContain(`/km/applications/${record._id}`);
    await vi.waitFor(() => expect(texts).toHaveLength(1));
    expect(texts[0].phone).toBe("+85512345678");
    expect(texts[0].text).toContain(`/km/applications/${record._id}`);
    const logs = await NotificationLogModel.find({ template: "REQUEST_APPROVED" });
    expect(logs.map((l) => `${l.channel}:${l.status}`).sort()).toEqual(["IN_APP:SENT", "SMS:SENT"]);
  });

  it("sends nothing while switched off, and says why an SMS was skipped", async () => {
    const record = await due();
    await NotificationTemplateModel.updateOne(
      { key: "PAYMENT_PAID" },
      { $set: { enabled: false } },
    );
    await fireEvent("PAYMENT_PAID", record._id, { bank: "ABA" });
    expect(await NotificationLogModel.countDocuments()).toBe(0);

    await NotificationTemplateModel.updateOne({ key: "PAYMENT_PAID" }, { $set: { enabled: true } });
    await fireEvent("PAYMENT_PAID", record._id, { bank: "ABA" });
    const skipped = await NotificationLogModel.findOne({ channel: "SMS" });
    expect(skipped!.status).toBe("SKIPPED");
    expect(skipped!.error).toMatch(/phone/);
    expect(texts).toHaveLength(0);
  });

  it("lets the admin add a notification for any logged action, and send one by hand", async () => {
    await ApplicantModelPhone();
    const record = await due();
    const made = await api("post", "/notification-templates").send({
      name: "Review started",
      trigger: { kind: "TRACKING", value: "REVIEW" },
      channels: { in_app: true, sms: false },
      title_en: "We are reviewing",
      message_en: "{{single_id}} is being reviewed.",
    });
    expect(made.body.status).toBe(1);
    expect(made.body.data.key).toBe("REVIEW_STARTED");

    await RequestTrackingModel.create({ ref_id: record._id, status: "REVIEW" });
    await vi.waitFor(async () =>
      expect(await ApplicantNotificationModel.countDocuments({ template: "REVIEW_STARTED" })).toBe(
        1,
      ),
    );

    const manual = await api("post", "/notification-templates").send({
      name: "Hello",
      trigger: { kind: "MANUAL" },
      channels: { in_app: true, sms: false },
      title_en: "Hello",
      message_en: "About {{single_id}}",
    });
    const sent = await api("post", `/notification-templates/${manual.body.data.key}/send`).send({
      requests: [record.single_id, "NOPE"],
    });
    expect(sent.body.data).toEqual({ sent: 1, not_found: ["NOPE"] });
  });

  it("keeps built-in ones, validates, is for admins and keeps a log", async () => {
    expect((await api("delete", "/notification-templates/PAYMENT_PAID")).body.status).toBe(-1);
    const bad = await api("post", "/notification-templates").send({
      name: "x",
      trigger: { kind: "TRACKING", value: "NOT_AN_ACTION" },
      title_en: "t",
      message_en: "m",
    });
    expect(bad.body.status).toBe(-1);
    const off = await api("patch", "/notification-templates/PAYMENT_PAID/enabled").send({
      enabled: false,
    });
    expect(off.body.data.enabled).toBe(false);
    const preview = await api("post", "/notification-templates/preview").send({
      title_en: "T {{single_id}}",
      message_en: "M {{amount}}",
    });
    expect(preview.body.data.in_app.en.message).toBe("M 1,060,000");
    expect((await api("get", "/notification-templates", applicant.token)).status).not.toBe(200);
    expect((await api("get", "/notification-logs")).body.status).toBe(1);
  });
});

describe("starter templates", () => {
  it("only use triggers the system really fires, and a known functionality", () => {
    for (const starter of STARTERS) {
      expect(CATEGORIES).toContain(starter.category);
      const { kind, value } = starter.trigger;
      if (kind === "TRACKING") expect(TRACKING_ACTIONS).toContain(value);
      if (kind === "EVENT") expect(Object.keys(SYSTEM_EVENTS)).toContain(value);
    }
  });

  it("are served with the functionalities, and a notification keeps its functionality", async () => {
    const meta = await api("get", "/notification-templates/meta");
    expect(meta.body.data.starters.length).toBe(STARTERS.length);
    expect(meta.body.data.categories).toContain("Payment");
    const made = await api("post", "/notification-templates").send({
      name: "Assigned",
      category: "Application",
      trigger: { kind: "TRACKING", value: "ASSIGN" },
      title_en: "t",
      message_en: "m",
    });
    expect(made.body.data.category).toBe("Application");
    expect((await NotificationTemplateModel.findOne({ key: "PAYMENT_PAID" }))!.category).toBe(
      "Payment",
    );
  });
});

async function ApplicantModelPhone() {
  const { default: ApplicantModel } = await import("../../src/models/applicant.model");
  await ApplicantModel.updateOne(
    { _id: applicant.applicant._id },
    { $set: { mobile_phone: "012 345 678" } },
  );
}
