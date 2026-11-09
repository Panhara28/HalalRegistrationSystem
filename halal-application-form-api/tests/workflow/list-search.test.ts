import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { APP_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { bearer, createRequest, createUser, seedDefaultRoles } from "../helpers/factories";

useDatabase();

// GET /v1/admin/requests and /v1/admin/applications — the search params the
// admin list pages send: single_id, company_name / name, name_en, name_kh.
describe("admin list search", () => {
  let admin: Awaited<ReturnType<typeof createUser>>;

  const list = (path: string, query: Record<string, string>) =>
    request(app).get(`/v1/admin/${path}`).query(query).set(bearer(admin.token));

  const foundIds = async (query: Record<string, string>) => {
    const res = await list("requests", query);
    expect(res.body.status).toBe(1);
    return res.body.data.requests.map((item: { single_id: string }) => item.single_id).sort();
  };

  beforeEach(async () => {
    await seedDefaultRoles();
    admin = await createUser(ROLES.ADMIN);
    await createRequest({
      single_id: "REQ-A",
      name_en: "Golden Rice (Cambodia)",
      name_kh: "អង្ករ",
    });
    await createRequest({
      single_id: "REQ-B",
      name_en: "Silver Noodle",
      name_kh: "មី Golden",
      status: APP_STATUS.APPROVED,
    });
  });

  it("searches both name languages with company_name", async () => {
    expect(await foundIds({ company_name: "golden" })).toEqual(["REQ-A", "REQ-B"]);
  });

  it("searches only the English name with name_en", async () => {
    expect(await foundIds({ name_en: "golden" })).toEqual(["REQ-A"]);
  });

  it("searches only the Khmer name with name_kh", async () => {
    expect(await foundIds({ name_kh: "golden" })).toEqual(["REQ-B"]);
  });

  it("searches the registration ID with single_id", async () => {
    expect(await foundIds({ single_id: "req-b" })).toEqual(["REQ-B"]);
  });

  it("applies every filter together", async () => {
    expect(await foundIds({ company_name: "golden", status: "APPROVED" })).toEqual(["REQ-B"]);
    expect(await foundIds({ company_name: "golden", single_id: "REQ-A" })).toEqual(["REQ-A"]);
    expect(await foundIds({ name_en: "silver", name_kh: "អង្ករ" })).toEqual([]);
  });

  it("treats regex characters as plain text", async () => {
    expect(await foundIds({ company_name: "(Cambodia)" })).toEqual(["REQ-A"]);
    expect(await foundIds({ company_name: "(" })).toEqual(["REQ-A"]);
    expect(await foundIds({ company_name: "." })).toEqual([]);
    expect(await foundIds({ single_id: ".*" })).toEqual([]);
  });

  it("does not fail on regex characters in the applications list", async () => {
    for (const [param, text] of [
      ["name", "("],
      ["single_id", "["],
      ["name_en", "*"],
      ["name_kh", "+"],
    ]) {
      const res = await list("applications", { [param]: text });
      expect(res.body.status).toBe(1);
      expect(res.body.data.applications).toEqual([]);
    }
  });
});
