import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { ROLES } from "../../src/utils/constants";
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

// GET /v1/admin/requests — ordered by the date the list shows: submitted_at,
// or createdAt for a request that was never submitted.
describe("admin request list order", () => {
  let admin: Awaited<ReturnType<typeof createUser>>;
  let office: Awaited<ReturnType<typeof createDepartment>>;
  let reviewer: Awaited<ReturnType<typeof createUser>>;

  const list = (query: Record<string, string>, token = admin.token) =>
    request(app).get("/v1/admin/requests").query(query).set(bearer(token));

  const ids = async (query: Record<string, string>, token?: string) => {
    const res = await list(query, token);
    expect(res.body.status).toBe(1);
    return res.body.data.requests.map((item: { single_id: string }) => item.single_id);
  };

  beforeEach(async () => {
    await seedDefaultRoles();
    admin = await createUser(ROLES.ADMIN);
    office = await createDepartment();
    reviewer = await createUser(ROLES.REVIEWER, office._id);

    // Drafted first, submitted last.
    await createRequest({
      single_id: "SLOW",
      createdAt: day(1),
      submitted_at: day(9),
      department: office._id,
      user: reviewer.user._id,
    });
    await createRequest({ single_id: "MID", createdAt: day(4), submitted_at: day(5) });
    await createRequest({ single_id: "EARLY", createdAt: day(2), submitted_at: day(3) });
    // Never submitted: falls back to its created date.
    await createRequest({ single_id: "UNSENT", createdAt: day(7), submitted_at: null });
  });

  it("lists the most recently submitted first by default", async () => {
    expect(await ids({})).toEqual(["SLOW", "UNSENT", "MID", "EARLY"]);
  });

  it("lists the earliest submitted first with order=oldest", async () => {
    expect(await ids({ order: "oldest" })).toEqual(["EARLY", "MID", "UNSENT", "SLOW"]);
  });

  it("keeps the order across pages", async () => {
    expect(await ids({ limit: "2", page: "1" })).toEqual(["SLOW", "UNSENT"]);
    expect(await ids({ limit: "2", page: "2" })).toEqual(["MID", "EARLY"]);
    const res = await list({ limit: "2", page: "2" });
    expect(res.body.data.total).toBe(4);
  });

  it("still filters by department and officer id", async () => {
    expect(await ids({ allocate: String(office._id) })).toEqual(["SLOW"]);
    expect(await ids({ assign: String(reviewer.user._id) })).toEqual(["SLOW"]);
  });

  it("still limits a reviewer to their department and unrouted requests", async () => {
    const other = await createUser(ROLES.REVIEWER, (await createDepartment())._id);
    expect(await ids({}, reviewer.token)).toEqual(["SLOW"]);
    expect(await ids({}, other.token)).toEqual([]);
  });

  it("still returns the department and assigned officer", async () => {
    const res = await list({ single_id: "SLOW" });
    const [item] = res.body.data.requests;
    expect(item.department.name_en).toBe(office.name_en);
    expect(item.user.username).toBe(reviewer.user.username);
    expect(item.user.password).toBeUndefined();
  });
});
