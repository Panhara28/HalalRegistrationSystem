import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../src/app";
import FileModel from "../../src/models/file.model";
import { ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { bearer, createApplicant, createUser } from "../helpers/factories";

useDatabase();

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("fake image body"),
]);
const PDF = Buffer.from("%PDF-1.7\nfake pdf body");

const upload = (token: string, content: Buffer, filename: string, contentType: string) =>
  request(app)
    .post("/v1/files/upload")
    .set(bearer(token))
    .attach("file", content, { filename, contentType });

const download = (token: string | null, id: string) => {
  const req = request(app).get(`/v1/files/${id}/download`);
  return token ? req.set(bearer(token)) : req;
};

describe("uploaded files", () => {
  it("stores an allowed file and returns it byte-for-byte to its owner", async () => {
    const owner = await createApplicant();

    const uploaded = await upload(owner.token, PDF, "permit.pdf", "application/pdf");
    expect(uploaded.body.status).toBe(1);

    const res = await download(owner.token, uploaded.body.data._id)
      .buffer(true)
      .parse((r, done) => {
        const chunks: Buffer[] = [];
        r.on("data", (chunk: Buffer) => chunks.push(chunk));
        r.on("end", () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.compare(res.body, PDF)).toBe(0);
  });

  it("does not serve an applicant another applicant's file", async () => {
    const owner = await createApplicant();
    const stranger = await createApplicant();
    const uploaded = await upload(owner.token, PNG, "id-card.png", "image/png");

    const res = await download(stranger.token, uploaded.body.data._id);

    expect(res.status).toBe(404);
  });

  it("serves any file to staff, and nothing to anonymous callers", async () => {
    const owner = await createApplicant();
    const staff = await createUser(ROLES.REVIEWER);
    const uploaded = await upload(owner.token, PNG, "id-card.png", "image/png");

    expect((await download(staff.token, uploaded.body.data._id)).status).toBe(200);
    expect((await download(null, uploaded.body.data._id)).status).toBe(401);
  });

  it("does not serve an applicant a file with no recorded owner", async () => {
    const applicant = await createApplicant();
    const uploaded = await upload(applicant.token, PNG, "id-card.png", "image/png");
    // As files looked before ownership was recorded: stored, but unowned.
    await FileModel.updateOne(
      { _id: uploaded.body.data._id },
      { $set: { uploaded_by: null, uploaded_by_kind: null } },
    );

    const res = await download(applicant.token, uploaded.body.data._id);

    expect(res.status).toBe(404);
  });

  it("answers 404 when the stored bytes are gone", async () => {
    const staff = await createUser(ROLES.ADMIN);
    const lost = await FileModel.create({
      filename: "old.pdf",
      original_name: "old.pdf",
      path: "/nonexistent/old.pdf",
    });

    const res = await download(staff.token, String(lost._id));

    expect(res.status).toBe(404);
  });

  it("decides the type from the content, not from what the client claims", async () => {
    const applicant = await createApplicant();
    const html = Buffer.from("<html><script>alert(1)</script></html>");

    const disguised = await upload(applicant.token, html, "photo.png", "image/png");
    expect(disguised.body.status).not.toBe(1);
    expect(await FileModel.countDocuments()).toBe(0);

    // A real PNG sent with a misleading name and type is stored as a PNG.
    const mislabelled = await upload(applicant.token, PNG, "photo.exe", "application/octet-stream");
    expect(mislabelled.body.status).toBe(1);
    const saved = await FileModel.findById(mislabelled.body.data._id).lean();
    expect(saved?.mimetype).toBe("image/png");
    expect(saved?.filename).toMatch(/\.png$/);
  });

  it("refuses uploads without a login", async () => {
    const res = await request(app)
      .post("/v1/files/upload")
      .attach("file", PNG, { filename: "a.png", contentType: "image/png" });

    expect(res.status).toBe(401);
  });
});
