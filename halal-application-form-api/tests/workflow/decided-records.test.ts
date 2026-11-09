import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import ApplicationModel from "../../src/models/application.model";
import { APP_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createDepartment,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

// GET /v1/admin/decided-records — the admin "Applications" page: decided
// requests and applications as one filtered, ordered, paged list.
describe("admin decided records list", () => {
  let admin: Awaited<ReturnType<typeof createUser>>;
  let office: Awaited<ReturnType<typeof createDepartment>>;
  let reviewer: Awaited<ReturnType<typeof createUser>>;

  const list = (query: Record<string, string>, token = admin.token) =>
    request(app).get("/v1/admin/decided-records").query(query).set(bearer(token));

  const ids = async (query: Record<string, string>, token?: string) => {
    const res = await list(query, token);
    expect(res.body.status).toBe(1);
    return res.body.data.records.map((item: { single_id: string }) => item.single_id);
  };

  beforeEach(async () => {
    await seedDefaultRoles();
    admin = await createUser(ROLES.ADMIN);
    office = await createDepartment();
    reviewer = await createUser(ROLES.REVIEWER, office._id);

    await createRequest({
      single_id: "REQ-APPROVED",
      name_en: "Golden Rice (Cambodia)",
      name_kh: "អង្ករ",
      status: APP_STATUS.APPROVED,
      createdAt: day(1),
      submitted_at: day(8),
      department: office._id,
      user: reviewer.user._id,
    });
    await createRequest({
      single_id: "REQ-RETURNED",
      name_en: "Silver Noodle",
      name_kh: "មី",
      status: APP_STATUS.RETURNED,
      createdAt: day(2),
      submitted_at: day(4),
    });
    // Not decided yet — belongs to the Requests page.
    await createRequest({ single_id: "REQ-OPEN", name_en: "Golden Tea", submitted_at: day(9) });
    await createRequest({
      single_id: "REQ-DRAFT",
      status: APP_STATUS.DRAFT,
      submitted_at: null,
    });

    await ApplicationModel.create({
      single_id: "APP-REJECTED",
      name_en: "Golden Sauce",
      name_kh: "ទឹកជ្រលក់",
      status: APP_STATUS.REJECTED,
      createdAt: day(6),
      department: office._id,
    });
    await ApplicationModel.create({
      single_id: "APP-DRAFT",
      name_en: "Golden Draft",
      name_kh: "ព្រាង",
      status: APP_STATUS.DRAFT,
      createdAt: day(7),
    });
  });

  it("lists only decided records from both sources, newest first", async () => {
    const res = await list({});
    expect(res.body.data.total).toBe(3);
    expect(
      res.body.data.records.map((r: { single_id: string; source: string }) => [
        r.single_id,
        r.source,
      ]),
    ).toEqual([
      ["REQ-APPROVED", "requests"],
      ["APP-REJECTED", "applications"],
      ["REQ-RETURNED", "requests"],
    ]);
  });

  it("orders oldest first with order=oldest", async () => {
    expect(await ids({ order: "oldest" })).toEqual([
      "REQ-RETURNED",
      "APP-REJECTED",
      "REQ-APPROVED",
    ]);
  });

  it("pages the merged list and reports the full total", async () => {
    const first = await list({ limit: "2", page: "1" });
    const second = await list({ limit: "2", page: "2" });
    expect(first.body.data.records).toHaveLength(2);
    expect(second.body.data.records.map((r: { single_id: string }) => r.single_id)).toEqual([
      "REQ-RETURNED",
    ]);
    expect(first.body.data.total).toBe(3);
    expect(second.body.data.total).toBe(3);
  });

  it("applies the name and registration ID search to both sources", async () => {
    expect(await ids({ company_name: "golden" })).toEqual(["REQ-APPROVED", "APP-REJECTED"]);
    expect(await ids({ name_en: "sauce" })).toEqual(["APP-REJECTED"]);
    expect(await ids({ name_kh: "មី" })).toEqual(["REQ-RETURNED"]);
    expect(await ids({ single_id: "app-" })).toEqual(["APP-REJECTED"]);
    expect(await ids({ company_name: "(Cambodia)" })).toEqual(["REQ-APPROVED"]);
    expect(await ids({ company_name: "." })).toEqual([]);
  });

  it("narrows to the chosen decided statuses", async () => {
    expect(await ids({ status: "REJECTED" })).toEqual(["APP-REJECTED"]);
    expect(await ids({ status: "APPROVED,RETURNED" })).toEqual(["REQ-APPROVED", "REQ-RETURNED"]);
  });

  it("never lists undecided records, whatever status is asked for", async () => {
    expect(await ids({ status: "REQUEST" })).toHaveLength(3);
    expect(await ids({ status: "DRAFT" })).not.toContain("REQ-DRAFT");
  });

  it("filters by department and officer", async () => {
    expect(await ids({ allocate: String(office._id) })).toEqual(["REQ-APPROVED", "APP-REJECTED"]);
    expect(await ids({ assign: String(reviewer.user._id) })).toEqual(["REQ-APPROVED"]);
  });

  it("limits a reviewer to their own department", async () => {
    const other = await createUser(ROLES.REVIEWER, (await createDepartment())._id);
    const unplaced = await createUser(ROLES.REVIEWER);
    expect(await ids({}, reviewer.token)).toEqual(["REQ-APPROVED", "APP-REJECTED"]);
    expect(await ids({}, other.token)).toEqual([]);
    expect(await ids({}, unplaced.token)).toEqual([]);
  });

  it("limits a halal expert to the requests assigned to them", async () => {
    const expert = await createUser(ROLES.HALAL_EXPERT);
    expect(await ids({}, expert.token)).toEqual([]);
    await createRequest({
      single_id: "REQ-EXPERT",
      status: APP_STATUS.EXPERT_REVIEW,
      submitted_at: day(3),
      user: expert.user._id,
    });
    expect(await ids({}, expert.token)).toEqual(["REQ-EXPERT"]);
  });

  it("returns the department and officer without the password", async () => {
    const res = await list({ single_id: "REQ-APPROVED" });
    const [item] = res.body.data.records;
    expect(item.department.name_en).toBe(office.name_en);
    expect(item.user.username).toBe(reviewer.user.username);
    expect(item.user.password).toBeUndefined();
  });

  it("refuses a caller who is not signed in", async () => {
    const res = await request(app).get("/v1/admin/decided-records");
    expect(res.body.status).not.toBe(1);
    expect(res.body.data?.records).toBeUndefined();
  });
});
