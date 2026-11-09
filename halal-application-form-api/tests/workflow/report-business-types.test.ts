import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { bearer, createRequest, createUser, seedDefaultRoles } from "../helpers/factories";

useDatabase();

const at = (iso: string) => new Date(iso);
const business = (...types: string[]) =>
  JSON.stringify(types.map((type) => ({ type, products: [{ name: `${type} product` }] })));

describe("dashboard: approved requests by type of business", () => {
  let admin: Awaited<ReturnType<typeof createUser>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    admin = await createUser(ROLES.ADMIN, null);
    await createRequest({
      single_id: "B-1",
      status: "APPROVED",
      submitted_at: at("2026-01-10T02:00:00Z"),
      reference: { tb_business_data: business("Foods") },
    });
    await createRequest({
      single_id: "B-2",
      status: "APPROVED",
      submitted_at: at("2026-01-11T02:00:00Z"),
      reference: { tb_business_data: business("Foods", "Beverages") },
    });
    await createRequest({
      single_id: "B-3",
      status: "APPROVED",
      submitted_at: at("2026-01-12T02:00:00Z"),
      reference: { tb_business_data: business("Dairy products and analogues") }, // not a business type
    });
    // Not approved yet: left out of the chart.
    await createRequest({
      single_id: "B-5",
      status: "REQUEST",
      submitted_at: at("2026-01-13T02:00:00Z"),
      reference: { tb_business_data: business("Foods") },
    });
    await createRequest({
      single_id: "B-4",
      status: "APPROVED",
      submitted_at: at("2026-03-01T02:00:00Z"),
      reference: { tb_business_data: business("Services") },
    });
  });

  it('counts a request once under each of its business types, and "" when it has none', async () => {
    const res = await request(app)
      .get("/v1/admin/reports")
      .query({ from: "2026-01-01T00:00:00Z", to: "2026-01-31T23:59:59Z" })
      .set(bearer(admin.token));
    expect(res.body.data.byBusinessType).toEqual({ Foods: 2, Beverages: 1, "": 1 });
  });

  it("follows the date range", async () => {
    const res = await request(app).get("/v1/admin/reports").set(bearer(admin.token));
    expect(res.body.data.byBusinessType).toEqual({
      Foods: 2,
      Beverages: 1,
      Services: 1,
      "": 1,
    });
  });
});

describe("dashboard: certificates issued, by kind", () => {
  it("counts each issued certificate as New, Renewal or Amendment, by the day it was issued", async () => {
    await seedDefaultRoles();
    const admin = await createUser(ROLES.ADMIN, null);
    const approved = (cabinetAt: string) => ({
      status: "APPROVED",
      submitted_at: at("2026-01-01T00:00:00Z"),
      cabinet_at: at(cabinetAt),
    });
    const change = (type: string, replacedIssuedAt: string, annex = false) => ({
      request_type: type,
      outcome: "APPROVED",
      reference: {},
      annex_products: annex ? [{ category: "Foods", name: "Yogurt" }] : [],
      previous_issued_at: at(replacedIssuedAt),
      at: at("2026-06-01T00:00:00Z"),
    });
    // A new certificate issued 20 Jan.
    await createRequest({
      single_id: "C-1",
      certificate_approval: approved("2026-01-20T00:00:00Z"),
    });
    // Issued 10 Jan, then renewed: the renewal's certificate issued 20 Mar.
    await createRequest({
      single_id: "C-2",
      certificate_approval: approved("2026-03-20T00:00:00Z"),
      change_history: [change("RENEW_HALAL_CERT", "2026-01-10T00:00:00Z")],
    });
    // Issued 1 Feb, then amended (added products): the amendment issued 15 Feb.
    await createRequest({
      single_id: "C-3",
      certificate_approval: approved("2026-02-15T00:00:00Z"),
      change_history: [change("AMEND_APPLICATION", "2026-02-01T00:00:00Z", true)],
    });
    // Still waiting on the Cabinet: nothing issued yet.
    await createRequest({
      single_id: "C-4",
      certificate_approval: {
        status: "PENDING_CABINET",
        submitted_at: at("2026-01-05T00:00:00Z"),
      },
    });
    // An amendment that added nothing issues no new certificate.
    await createRequest({
      single_id: "C-5",
      certificate_approval: approved("2026-01-25T00:00:00Z"),
      change_history: [change("AMEND_APPLICATION", "2026-01-25T00:00:00Z", false)],
    });

    const all = await request(app).get("/v1/admin/reports").set(bearer(admin.token));
    expect(all.body.data.issuedCertificates).toEqual({
      total: 6,
      new: 4,
      renewal: 1,
      amendment: 1,
    });

    const january = await request(app)
      .get("/v1/admin/reports")
      .query({ from: "2026-01-01T00:00:00Z", to: "2026-01-31T23:59:59Z" })
      .set(bearer(admin.token));
    // C-1 (20 Jan), C-2's original (10 Jan), C-5 (25 Jan).
    expect(january.body.data.issuedCertificates).toEqual({
      total: 3,
      new: 3,
      renewal: 0,
      amendment: 0,
    });
  });
});
