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

// ?request_types= narrows every list to one kind of request.
describe("request type filter", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;
  let admin: Awaited<ReturnType<typeof createUser>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
    admin = await createUser(ROLES.ADMIN, (await createDepartment())._id);
    const mine = { applicant: applicant.applicant._id, status: APP_STATUS.EXPERT_REVIEW };
    await createRequest({ ...mine, single_id: "NEW-1", request_types: "NEW_REQUEST" });
    await createRequest({ ...mine, single_id: "AMEND-1", request_types: "AMENDMENT_REQUEST" });
    await createRequest({ ...mine, single_id: "AUDIT-1", request_types: "RE_AUDIT_REQUEST" });
    await ApplicationModel.collection.insertOne({
      single_id: "APP-1",
      applicant: applicant.applicant._id,
      status: APP_STATUS.EXPERT_REVIEW,
      createdAt: new Date(),
    });
  });

  const ids = (records: { single_id: string }[]) => records.map((r) => r.single_id).sort();

  it("filters the applicant's own list, leaving out applications", async () => {
    const all = await request(app).get("/v1/my-records").set(bearer(applicant.token));
    const audit = await request(app)
      .get("/v1/my-records?request_types=RE_AUDIT_REQUEST")
      .set(bearer(applicant.token));

    expect(ids(all.body.data.records)).toEqual(["AMEND-1", "APP-1", "AUDIT-1", "NEW-1"]);
    expect(ids(audit.body.data.records)).toEqual(["AUDIT-1"]);
    expect(audit.body.data.total).toBe(1);
  });

  it("filters the admin request and decided lists", async () => {
    const requests = await request(app)
      .get("/v1/admin/requests?request_types=AMENDMENT_REQUEST")
      .set(bearer(admin.token));
    const decided = await request(app)
      .get("/v1/admin/decided-records?request_types=NEW_REQUEST")
      .set(bearer(admin.token));

    expect(ids(requests.body.data.requests)).toEqual(["AMEND-1"]);
    expect(ids(decided.body.data.records)).toEqual(["NEW-1"]);
  });

  it("keeps a re-audited application in its own kind's list for the Halal Expert", async () => {
    // A Re-Audit turns request_types into RE_AUDIT_REQUEST; once the applicant
    // pays it is back at EXPERT_REVIEW and must still be in the New list.
    const expert = await createUser(ROLES.HALAL_EXPERT);
    await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.EXPERT_REVIEW,
      single_id: "NEW-REAUDITED",
      request_type: "NEW_HALAL_CERT",
      request_types: "RE_AUDIT_REQUEST",
    });
    const list = (token: string, kind: string) =>
      request(app).get(`/v1/admin/requests?request_types=${kind}`).set(bearer(token));

    const forExpert = await list(expert.token, "NEW_REQUEST");
    const forAdmin = await list(admin.token, "NEW_REQUEST");
    const amendments = await list(expert.token, "AMENDMENT_REQUEST");

    expect(ids(forExpert.body.data.requests)).toContain("NEW-REAUDITED");
    expect(ids(forAdmin.body.data.requests)).toContain("NEW-REAUDITED");
    expect(ids(amendments.body.data.requests)).not.toContain("NEW-REAUDITED");
  });

  it("counts only unopened expert-stage requests with expert_review_status=PENDING_REVIEW", async () => {
    const expert = await createUser(ROLES.HALAL_EXPERT);
    await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.EXPERT_REVIEW,
      single_id: "NEW-UNOPENED",
      request_type: "NEW_HALAL_CERT",
      request_types: "NEW_REQUEST",
      expert_review_status: "PENDING_REVIEW",
    });
    await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.EXPERT_REVIEW,
      single_id: "NEW-OPENED",
      request_type: "NEW_HALAL_CERT",
      request_types: "NEW_REQUEST",
      expert_review_status: "REVIEWING",
    });
    const res = await request(app)
      .get(
        "/v1/admin/requests?status=EXPERT_REVIEW&expert_review_status=PENDING_REVIEW&request_types=NEW_REQUEST",
      )
      .set(bearer(expert.token));

    expect(ids(res.body.data.requests)).toContain("NEW-UNOPENED");
    expect(ids(res.body.data.requests)).not.toContain("NEW-OPENED");
  });

  it("ignores a value that isn't a request type", async () => {
    const res = await request(app)
      .get("/v1/my-records?request_types=BOGUS")
      .set(bearer(applicant.token));

    expect(res.body.data.records).toHaveLength(4);
  });
});
