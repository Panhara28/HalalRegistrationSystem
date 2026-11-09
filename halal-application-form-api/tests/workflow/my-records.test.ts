import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import ApplicationModel from "../../src/models/application.model";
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

// GET /v1/my-records — the applicant app's "My Applications" page.
describe("applicant's own records list", () => {
  let me: Awaited<ReturnType<typeof createApplicant>>;
  let someoneElse: Awaited<ReturnType<typeof createApplicant>>;

  const list = (query: Record<string, string> = {}, token = me.token) =>
    request(app).get("/v1/my-records").query(query).set(bearer(token));

  const ids = async (query: Record<string, string> = {}, token?: string) => {
    const res = await list(query, token);
    expect(res.body.status).toBe(1);
    return res.body.data.records.map((item: { single_id: string }) => item.single_id);
  };

  beforeEach(async () => {
    await seedDefaultRoles();
    me = await createApplicant();
    someoneElse = await createApplicant();
    const office = await createDepartment();
    const officer = await createUser(ROLES.REVIEWER, office._id);

    await createRequest({
      single_id: "MINE-SENT",
      name_en: "Golden Rice (KH)",
      applicant: me.applicant._id,
      status: APP_STATUS.REVIEWING,
      createdAt: day(1),
      submitted_at: day(9),
      department: office._id,
      user: officer.user._id,
    });
    await createRequest({
      single_id: "MINE-DRAFT",
      name_en: "Golden Tea",
      applicant: me.applicant._id,
      status: APP_STATUS.DRAFT,
      createdAt: day(5),
      submitted_at: null,
    });
    await ApplicationModel.create({
      single_id: "MINE-APP",
      name_en: "Silver Sauce",
      name_kh: "ទឹកជ្រលក់",
      applicant: me.applicant._id,
      status: APP_STATUS.APPROVED,
      createdAt: day(7),
    });
    await createRequest({
      single_id: "THEIRS",
      name_en: "Golden Other",
      applicant: someoneElse.applicant._id,
      submitted_at: day(8),
    });
  });

  it("lists only the caller's requests and applications, newest first", async () => {
    const res = await list();
    expect(res.body.data.total).toBe(3);
    expect(
      res.body.data.records.map((r: { single_id: string; source: string }) => [
        r.single_id,
        r.source,
      ]),
    ).toEqual([
      ["MINE-SENT", "requests"],
      ["MINE-APP", "applications"],
      ["MINE-DRAFT", "requests"],
    ]);
    expect(await ids({}, someoneElse.token)).toEqual(["THEIRS"]);
  });

  it("does not expose staff details", async () => {
    const res = await list({ name: "rice" });
    const [item] = res.body.data.records;
    expect(typeof item.department).toBe("string");
    expect(typeof item.user).toBe("string");
  });

  it("orders, pages, and filters by status and name", async () => {
    expect(await ids({ order: "oldest" })).toEqual(["MINE-DRAFT", "MINE-APP", "MINE-SENT"]);
    expect(await ids({ limit: "2", page: "2" })).toEqual(["MINE-DRAFT"]);
    expect((await list({ limit: "2", page: "2" })).body.data.total).toBe(3);
    expect(await ids({ status: "DRAFT" })).toEqual(["MINE-DRAFT"]);
    expect(await ids({ name: "golden" })).toEqual(["MINE-SENT", "MINE-DRAFT"]);
    expect(await ids({ name: "ទឹកជ្រលក់" })).toEqual(["MINE-APP"]);
    expect(await ids({ name: "(KH)" })).toEqual(["MINE-SENT"]);
    expect(await ids({ name: ".*" })).toEqual([]);
  });

  it("ignores a status that is not plain text", async () => {
    const res = await request(app).get("/v1/my-records?status[$ne]=DRAFT").set(bearer(me.token));
    expect(res.body.status).toBe(1);
    expect(res.body.data.total).toBe(3);
  });

  it("refuses staff and callers who are not signed in", async () => {
    const admin = await createUser(ROLES.ADMIN);
    for (const res of [
      await request(app).get("/v1/my-records"),
      await request(app).get("/v1/my-records").set(bearer(admin.token)),
    ]) {
      expect(res.body.status).not.toBe(1);
      expect(res.body.data?.records).toBeUndefined();
    }
  });
});
