import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import FileModel from "../../src/models/file.model";
import { ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { bearer, createUser, seedDefaultRoles } from "../helpers/factories";

useDatabase();

describe("signature and seal records", () => {
  let admin: Awaited<ReturnType<typeof createUser>>;
  let reviewer: Awaited<ReturnType<typeof createUser>>;

  const file = (mimetype: string) =>
    FileModel.create({
      filename: "f.png",
      original_name: "f.png",
      mimetype,
      uploaded_by: admin.user._id,
      uploaded_by_kind: "user",
    });
  const post = (token: string, body: Record<string, unknown>) =>
    request(app).post("/v1/admin/signature-seals").set(bearer(token)).send(body);

  beforeEach(async () => {
    await seedDefaultRoles();
    admin = await createUser(ROLES.ADMIN, null);
    reviewer = await createUser(ROLES.REVIEWER, null);
  });

  it("creates a record with a generated ID and who created it", async () => {
    const signature = await file("image/png");
    const seal = await file("image/png");
    const res = await post(admin.token, {
      person_id: String(admin.user._id),
      signature_file: String(signature._id),
      seal_file: String(seal._id),
    });
    expect(res.body.status).toBe(1);
    expect(res.body.data.seal_no).toBe("SS-0001");
    expect(res.body.data.person_name).toBe(
      `${admin.user.first_name_en} ${admin.user.last_name_en}`,
    );
    expect(String(res.body.data.person)).toBe(String(admin.user._id));
    expect(String(res.body.data.created_by)).toBe(String(admin.user._id));

    const second = await post(admin.token, {
      person_id: String(reviewer.user._id),
      seal_file: String(seal._id),
    });
    expect(second.body.data.seal_no).toBe("SS-0002");

    const list = await request(app).get("/v1/admin/signature-seals").set(bearer(admin.token));
    expect(list.body.data.total).toBe(2);
    expect(list.body.data.items[1].signature_file.original_name).toBe("f.png");
    // Each page lists only its own kind.
    const sealOnly = await request(app)
      .get("/v1/admin/signature-seals")
      .query({ kind: "seal" })
      .set(bearer(admin.token));
    expect(sealOnly.body.data.total).toBe(2);
    const sigOnly = await request(app)
      .get("/v1/admin/signature-seals")
      .query({ kind: "signature" })
      .set(bearer(admin.token));
    expect(sigOnly.body.data.total).toBe(1);
    const found = await request(app)
      .get("/v1/admin/signature-seals")
      .query({ search: reviewer.user.first_name_en })
      .set(bearer(admin.token));
    expect(found.body.data.items.map((i: { person: string }) => String(i.person))).toEqual([
      String(reviewer.user._id),
    ]);
  });

  it("needs a name and at least one image file", async () => {
    const png = await file("image/png");
    const pdf = await file("application/pdf");
    const who = String(admin.user._id);
    expect((await post(admin.token, { signature_file: String(png._id) })).body.status).toBe(-1);
    expect(
      (await post(admin.token, { person_id: "nope", seal_file: String(png._id) })).body.status,
    ).toBe(-1);
    expect((await post(admin.token, { person_id: who })).body.status).toBe(-1);
    expect(
      (await post(admin.token, { person_id: who, signature_file: String(pdf._id) })).body.status,
    ).toBe(-1);
  });

  it("updates the record and records who updated it", async () => {
    const png = await file("image/png");
    const created = await post(admin.token, {
      person_id: String(admin.user._id),
      signature_file: String(png._id),
    });
    const other = await createUser(ROLES.ADMIN, null);
    const res = await request(app)
      .patch(`/v1/admin/signature-seals/${created.body.data._id}`)
      .set(bearer(other.token))
      .send({ person_id: String(reviewer.user._id), seal_file: String(png._id) });
    expect(res.body.status).toBe(1);
    expect(String(res.body.data.person)).toBe(String(reviewer.user._id));
    expect(String(res.body.data.created_by)).toBe(String(admin.user._id));
    expect(String(res.body.data.updated_by)).toBe(String(other.user._id));
    expect(String(res.body.data.seal_file)).toBe(String(png._id));
  });

  it("lists the staff users to choose from", async () => {
    const res = await request(app).get("/v1/admin/signature-seals/people").set(bearer(admin.token));
    expect(res.body.data.map((u: { _id: string }) => String(u._id))).toEqual(
      expect.arrayContaining([String(admin.user._id), String(reviewer.user._id)]),
    );
  });

  it("is for admins only", async () => {
    const res = await request(app).get("/v1/admin/signature-seals").set(bearer(reviewer.token));
    expect(res.status).toBeGreaterThanOrEqual(401);
  });
});
