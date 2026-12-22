import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import ApplicationModel from "../../src/models/application.model";
import ApplicationTrackingModel from "../../src/models/application-tracking.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import RoleModel from "../../src/models/role.model";
import { APP_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createDepartment,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

let admin: Awaited<ReturnType<typeof createUser>>;

const get = (path: string, query: Record<string, string> = {}, token = admin.token) =>
  request(app).get(`/v1/admin/${path}`).query(query).set(bearer(token));

beforeEach(async () => {
  await seedDefaultRoles();
  admin = await createUser(ROLES.ADMIN, null, {
    first_name_en: "Root",
    last_name_en: "Admin",
    email: "root@test.local",
    username: "root",
  });
});

// GET /v1/admin/activities — the Activities Log.
describe("admin activities list", () => {
  let officer: Awaited<ReturnType<typeof createUser>>;

  const notes = async (query: Record<string, string> = {}) => {
    const res = await get("activities", query);
    expect(res.body.status).toBe(1);
    return res.body.data.activities.map((item: { description: string }) => item.description);
  };

  beforeEach(async () => {
    officer = await createUser(ROLES.REVIEWER, null, {
      first_name_en: "Dara",
      last_name_en: "Sok",
      email: "dara@test.local",
    });
    const rice = await createRequest({ single_id: "REQ-RICE", name_en: "Golden Rice (KH)" });
    const sauce = await ApplicationModel.create({
      single_id: "APP-SAUCE",
      name_en: "Red Sauce",
      name_kh: "ទឹកជ្រលក់",
    });
    await RequestTrackingModel.create({
      ref_id: rice._id,
      status: "SUBMIT",
      description: "first",
      createdAt: day(1),
    });
    await ApplicationTrackingModel.create({
      ref_id: sauce._id,
      status: "APPROVE",
      description: "second",
      from_user: officer.user._id,
      createdAt: day(2),
    });
    await RequestTrackingModel.create({
      ref_id: rice._id,
      status: "APPROVE",
      description: "third (done)",
      from_user: admin.user._id,
      createdAt: day(3),
    });
  });

  it("merges request and application actions, newest first", async () => {
    const res = await get("activities");
    expect(res.body.data.total).toBe(3);
    expect(
      res.body.data.activities.map((a: { description: string; kind: string }) => [
        a.description,
        a.kind,
      ]),
    ).toEqual([
      ["third (done)", "requests"],
      ["second", "applications"],
      ["first", "requests"],
    ]);
  });

  it("returns the record and the actor without the password", async () => {
    const res = await get("activities", { search: "second" });
    const [item] = res.body.data.activities;
    expect(item.ref_id.single_id).toBe("APP-SAUCE");
    expect(item.from_user.first_name_en).toBe("Dara");
    expect(item.from_user.password).toBeUndefined();
  });

  it("opens one action with its record, actor and the record's other actions", async () => {
    const [item] = (await get("activities", { search: "third" })).body.data.activities;
    const res = await get(`activities/requests/${item._id}`);
    expect(res.body.status).toBe(1);
    expect(res.body.data.kind).toBe("requests");
    expect(res.body.data.description).toBe("third (done)");
    expect(res.body.data.ref_id.single_id).toBe("REQ-RICE");
    expect(res.body.data.from_user.first_name_en).toBe("Root");
    expect(res.body.data.from_user.password).toBeUndefined();
    expect(res.body.data.timeline.map((t: { description: string }) => t.description)).toEqual([
      "third (done)",
      "first",
    ]);
    expect((await get(`activities/other/${item._id}`)).body.status).toBe(-1);
    expect((await get("activities/requests/64b000000000000000000000")).body.status).toBe(0);
  });

  it("pages the merged list", async () => {
    expect(await notes({ limit: "2", page: "1" })).toEqual(["third (done)", "second"]);
    expect(await notes({ limit: "2", page: "2" })).toEqual(["first"]);
    expect((await get("activities", { limit: "2", page: "2" })).body.data.total).toBe(3);
  });

  it("filters by action", async () => {
    expect(await notes({ action: "APPROVE" })).toEqual(["third (done)", "second"]);
    expect(await notes({ action: "SUBMIT" })).toEqual(["first"]);
  });

  it("searches the note, the record and the actor", async () => {
    expect(await notes({ search: "FIRST" })).toEqual(["first"]);
    expect(await notes({ search: "req-rice" })).toEqual(["third (done)", "first"]);
    expect(await notes({ search: "red sauce" })).toEqual(["second"]);
    expect(await notes({ search: "ទឹកជ្រលក់" })).toEqual(["second"]);
    expect(await notes({ search: "dara sok" })).toEqual(["second"]);
    expect(await notes({ search: "root@test" })).toEqual(["third (done)"]);
  });

  it("combines search with the action filter", async () => {
    expect(await notes({ search: "rice", action: "APPROVE" })).toEqual(["third (done)"]);
  });

  it("treats regex characters as plain text", async () => {
    expect(await notes({ search: "(done)" })).toEqual(["third (done)"]);
    expect(await notes({ search: "(KH)" })).toEqual(["third (done)", "first"]);
    expect(await notes({ search: "(" })).toHaveLength(2);
    expect(await notes({ search: ".*" })).toEqual([]);
  });
});

// GET /v1/admin/reports — counts and records for Reports and the Dashboard.
describe("admin reports summary", () => {
  let office: Awaited<ReturnType<typeof createDepartment>>;
  let reviewer: Awaited<ReturnType<typeof createUser>>;

  const ids = (res: request.Response) =>
    res.body.data.records.map((item: { single_id: string }) => item.single_id);

  beforeEach(async () => {
    office = await createDepartment();
    reviewer = await createUser(ROLES.REVIEWER, office._id);
    await createRequest({
      single_id: "R-APPROVED",
      status: APP_STATUS.APPROVED,
      createdAt: day(1),
      submitted_at: day(10),
      department: office._id,
    });
    await createRequest({ single_id: "R-OPEN", createdAt: day(2), submitted_at: day(4) });
    await createRequest({
      single_id: "R-DRAFT",
      status: APP_STATUS.DRAFT,
      createdAt: day(6),
      submitted_at: null,
    });
    await ApplicationModel.create({
      single_id: "A-APPROVED",
      name_en: "App",
      name_kh: "កម្មវិធី",
      status: APP_STATUS.APPROVED,
      createdAt: day(8),
    });
  });

  it("counts every visible record by status and by source", async () => {
    const res = await get("reports");
    expect(res.body.status).toBe(1);
    expect(res.body.data.total).toBe(4);
    expect(res.body.data.byStatus).toEqual({ APPROVED: 2, REQUEST: 1, DRAFT: 1 });
    expect(res.body.data.bySource).toEqual({ requests: 3, applications: 1 });
    expect(ids(res)).toEqual(["R-APPROVED", "A-APPROVED", "R-DRAFT", "R-OPEN"]);
  });

  it("limits counts and records to the date range of the shown date", async () => {
    const res = await get("reports", {
      from: day(5).toISOString(),
      to: day(9).toISOString(),
    });
    expect(ids(res)).toEqual(["A-APPROVED", "R-DRAFT"]);
    expect(res.body.data.byStatus).toEqual({ APPROVED: 1, DRAFT: 1 });
    expect(res.body.data.bySource).toEqual({ requests: 1, applications: 1 });
  });

  it("narrows the records by status without changing the counts", async () => {
    const res = await get("reports", { status: "APPROVED" });
    expect(ids(res)).toEqual(["R-APPROVED", "A-APPROVED"]);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.byStatus).toEqual({ APPROVED: 2, REQUEST: 1, DRAFT: 1 });
  });

  it("pages the records and keeps the totals", async () => {
    const res = await get("reports", { limit: "1", page: "2" });
    expect(ids(res)).toEqual(["A-APPROVED"]);
    expect(res.body.data.total).toBe(4);
    expect(res.body.data.byStatus.APPROVED).toBe(2);
  });

  it("ignores a date that is not a date", async () => {
    const res = await get("reports", { from: "not-a-date" });
    expect(res.body.status).toBe(1);
    expect(res.body.data.total).toBe(4);
  });

  it("only counts what the caller may see", async () => {
    const res = await get("reports", {}, reviewer.token);
    // Their department's record, plus unrouted REQUESTs only if they are intake.
    expect(ids(res)).toEqual(["R-APPROVED"]);
    expect(res.body.data.byStatus).toEqual({ APPROVED: 1 });
    expect(res.body.data.bySource).toEqual({ requests: 1 });
  });
});

// The plain search boxes: administrators, external users, roles.
describe("admin search boxes", () => {
  it("searches administrators by name, username or email", async () => {
    await createUser(ROLES.ADMIN, null, {
      first_name_en: "Sokha (Lead)",
      last_name_en: "Chan",
      email: "sokha@test.local",
      username: "sokha",
    });
    const names = async (search: string) => {
      const res = await get("administrators", { search });
      expect(res.body.status).toBe(1);
      return res.body.data.administrators.map((u: { username: string }) => u.username).sort();
    };
    expect(await names("sokha")).toEqual(["sokha"]);
    expect(await names("ROOT@")).toEqual(["root"]);
    expect(await names("(Lead)")).toEqual(["sokha"]);
    expect(await names("(")).toEqual(["sokha"]);
    expect(await names(".")).toEqual(["root", "sokha"]); // the dot in the email addresses
    expect(await names(".*")).toEqual([]);
    expect(await names("")).toEqual(["root", "sokha"]);
  });

  it("searches external users by name, email or phone", async () => {
    await createApplicant({ email: "buyer+1@test.local", mobile_phone: "012345678" });
    await createApplicant({ email: "seller@test.local", mobile_phone: "098765432" });
    const emails = async (search: string) => {
      const res = await get("applicants", { search });
      expect(res.body.status).toBe(1);
      return res.body.data.applicants.map((a: { email: string }) => a.email).sort();
    };
    expect(await emails("buyer+1")).toEqual(["buyer+1@test.local"]);
    expect(await emails("0987")).toEqual(["seller@test.local"]);
    expect(await emails("[")).toEqual([]);
    expect(await emails(".*")).toEqual([]);
  });

  it("searches roles by name", async () => {
    await RoleModel.create({ key: "qa_lead", name: "QA (Lead)", permissions: [] });
    const names = async (search: string) => {
      const res = await get("roles", { search });
      expect(res.body.status).toBe(1);
      return res.body.data.map((r: { name: string }) => r.name);
    };
    expect(await names("(lead)")).toEqual(["QA (Lead)"]);
    expect(await names("(")).toEqual(["QA (Lead)"]);
    expect(await names(".*")).toEqual([]);
  });
});

// GET /v1/admin/certificates — certificates waiting for sign-off.
describe("admin certificates list", () => {
  const ids = (res: request.Response) =>
    res.body.data.certificates.map((item: { single_id: string }) => item.single_id);

  beforeEach(async () => {
    const sent = (n: number, status: string) => ({
      certificate_approval: { status, submitted_at: day(n), submitted_by: admin.user._id },
    });
    await createRequest({ single_id: "C-1", name_en: "Rice (A)", ...sent(1, "PENDING_OKNHA") });
    await createRequest({ single_id: "C-2", name_en: "Noodle", ...sent(2, "PENDING_CABINET") });
    await createRequest({ single_id: "C-3", name_en: "Rice (B)", ...sent(3, "PENDING_OKNHA") });
    await createRequest({ single_id: "C-4", name_en: "Rice done", ...sent(4, "APPROVED") });
  });

  it("lists the pending certificates, most recently sent first, with the total", async () => {
    const res = await get("certificates");
    expect(res.body.status).toBe(1);
    expect(ids(res)).toEqual(["C-3", "C-2", "C-1"]);
    expect(res.body.data.total).toBe(3);
  });

  it("lists the finished ones on the done tab", async () => {
    expect(ids(await get("certificates", { tab: "done" }))).toEqual(["C-4"]);
  });

  it("searches by registration ID or name, as plain text", async () => {
    expect(ids(await get("certificates", { search: "rice" }))).toEqual(["C-3", "C-1"]);
    expect(ids(await get("certificates", { search: "c-2" }))).toEqual(["C-2"]);
    expect(ids(await get("certificates", { search: "(B)" }))).toEqual(["C-3"]);
    expect(ids(await get("certificates", { search: ".*" }))).toEqual([]);
  });

  it("pages the list", async () => {
    const res = await get("certificates", { limit: "2", page: "2" });
    expect(ids(res)).toEqual(["C-1"]);
    expect(res.body.data.total).toBe(3);
  });
});

// GET /v1/admin/reports — the extra counts behind the dashboard charts.
describe("admin reports chart data", () => {
  beforeEach(async () => {
    const at = (iso: string) => new Date(iso);
    await createRequest({
      single_id: "T-1",
      request_type: "NEW_HALAL_CERT",
      submitted_at: at("2026-01-10T02:00:00Z"),
    });
    await createRequest({
      single_id: "T-2",
      request_type: "NEW_HALAL_CERT",
      submitted_at: at("2026-01-10T20:00:00Z"),
    });
    await createRequest({
      single_id: "T-3",
      request_type: "RENEW_HALAL_CERT",
      submitted_at: at("2026-02-03T05:00:00Z"),
    });
    await ApplicationModel.create({
      single_id: "T-APP",
      name_en: "App",
      name_kh: "កម្មវិធី",
      createdAt: at("2026-02-03T06:00:00Z"),
    });
  });

  it("counts requests by type, leaving applications out", async () => {
    const res = await get("reports");
    expect(res.body.data.byType).toEqual({ NEW_HALAL_CERT: 2, RENEW_HALAL_CERT: 1 });
    expect(res.body.data.timeline).toEqual([]);
  });

  it("counts records per day and per month", async () => {
    const perDay = await get("reports", { bucket: "day" });
    expect(perDay.body.data.timeline).toEqual([
      { at: "2026-01-10T00:00:00.000Z", total: 2 },
      { at: "2026-02-03T00:00:00.000Z", total: 2 },
    ]);
    const perMonth = await get("reports", { bucket: "month" });
    expect(perMonth.body.data.timeline).toEqual([
      { at: "2026-01-01T00:00:00.000Z", total: 2 },
      { at: "2026-02-01T00:00:00.000Z", total: 2 },
    ]);
  });

  it("draws the day boundary in the caller's time zone", async () => {
    // 20:00 UTC on the 10th is already the 11th in Phnom Penh (UTC+7).
    const res = await get("reports", { bucket: "day", tz: "Asia/Phnom_Penh" });
    expect(res.body.data.timeline).toEqual([
      { at: "2026-01-09T17:00:00.000Z", total: 1 },
      { at: "2026-01-10T17:00:00.000Z", total: 1 },
      { at: "2026-02-02T17:00:00.000Z", total: 2 },
    ]);
  });

  it("keeps the timeline inside the date range", async () => {
    const res = await get("reports", { bucket: "day", from: "2026-02-01T00:00:00Z" });
    expect(res.body.data.timeline).toEqual([{ at: "2026-02-03T00:00:00.000Z", total: 2 }]);
    expect(res.body.data.byType).toEqual({ RENEW_HALAL_CERT: 1 });
  });

  it("ignores an unknown bucket and falls back to UTC for an unknown time zone", async () => {
    expect((await get("reports", { bucket: "minute" })).body.data.timeline).toEqual([]);
    const res = await get("reports", { bucket: "day", tz: "Not/AZone" });
    expect(res.body.status).toBe(1);
    expect(res.body.data.timeline).toHaveLength(2);
  });
});
