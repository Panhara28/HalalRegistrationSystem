import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import ApplicantModel from "../../src/models/applicant.model";
import { useDatabase } from "../helpers/db";
import { bearer, createApplicant } from "../helpers/factories";

useDatabase();

let applicant: Awaited<ReturnType<typeof createApplicant>>;

const save = (body: Record<string, unknown>) =>
  request(app).put("/v1/profile").set(bearer(applicant.token)).send(body);

beforeEach(async () => {
  applicant = await createApplicant();
});

describe("profile", () => {
  it("saves the names and the phone, in the form used at registration", async () => {
    const res = await save({
      first_name_en: "Sok",
      last_name_en: "Dara",
      mobile_phone: "012 345 678",
    });
    expect(res.body.status).toBe(1);
    const saved = await ApplicantModel.findById(applicant.applicant._id);
    expect(saved?.first_name_en).toBe("Sok");
    expect(saved?.mobile_phone).toBe("+85512345678");
  });

  it("refuses a phone that is not a number", async () => {
    const res = await save({ mobile_phone: "000000000" });
    expect(res.body.status).toBe(0);
  });

  it("lets an old, unchanged phone through so the names can still be saved", async () => {
    await ApplicantModel.updateOne({ _id: applicant.applicant._id }, { mobile_phone: "000000000" });
    const res = await save({ first_name_en: "Sok", mobile_phone: "000000000" });
    expect(res.body.status).toBe(1);
    const saved = await ApplicantModel.findById(applicant.applicant._id);
    expect(saved?.first_name_en).toBe("Sok");
    expect(saved?.mobile_phone).toBe("000000000");
  });
});
