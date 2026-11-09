import fs from "fs";
import os from "os";
import path from "path";
import { Canvas } from "skia-canvas";
import { beforeEach, describe, expect, it } from "vitest";
import { buildHalalCertificatePdf } from "../../src/documents/halal-certificate.document";
import { CONFIREL_SAMPLE } from "../../src/documents/halal-certificate.sample";
import FileModel from "../../src/models/file.model";
import SignatureSealModel from "../../src/models/signature-seal.model";
import { certificateStamps } from "../../src/utils/certificate-stamps";
import { ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { createUser, seedDefaultRoles } from "../helpers/factories";

useDatabase();

// A small PNG on disk, stored like an uploaded file.
async function imageFile(owner: unknown) {
  const canvas = new Canvas(120, 120);
  const g = canvas.getContext("2d");
  g.fillStyle = "#c00";
  g.fillRect(10, 10, 100, 100);
  const file = path.join(os.tmpdir(), `stamp-${Date.now()}-${Math.random()}.png`);
  fs.writeFileSync(file, canvas.toBufferSync("png"));
  return FileModel.create({
    filename: path.basename(file),
    original_name: "stamp.png",
    path: file,
    storage: "disk",
    mimetype: "image/png",
    uploaded_by: owner,
    uploaded_by_kind: "user",
  });
}

describe("signature and seal on the certificate", () => {
  let oknha: Awaited<ReturnType<typeof createUser>>;
  let cabinet: Awaited<ReturnType<typeof createUser>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    oknha = await createUser(ROLES.OKNHA_EXPERT, null);
    cabinet = await createUser(ROLES.CABINET, null);
    for (const [user, kind] of [
      [oknha, "seal_file"],
      [oknha, "signature_file"],
      [cabinet, "seal_file"],
    ] as const) {
      await SignatureSealModel.create({
        seal_no: `SS-${Math.random().toString(36).slice(2, 8)}`,
        person_name: "Someone",
        person: user.user._id,
        [kind]: (await imageFile(user.user._id))._id,
      });
    }
  });

  it("uses each approver's images, and only once they have approved", async () => {
    const waiting = await certificateStamps({ oknha_by: oknha.user._id, oknha_at: null });
    expect(waiting).toEqual({ oknha: undefined, cabinet: undefined });

    const oknhaOnly = await certificateStamps({
      oknha_by: oknha.user._id,
      oknha_at: new Date(),
      cabinet_user: cabinet.user._id,
      cabinet_at: null,
    });
    expect(oknhaOnly.oknha?.seal?.length).toBeGreaterThan(0);
    expect(oknhaOnly.oknha?.signature?.length).toBeGreaterThan(0);
    expect(oknhaOnly.cabinet).toBeUndefined();

    const both = await certificateStamps({
      oknha_by: oknha.user._id,
      oknha_at: new Date(),
      cabinet_user: cabinet.user._id,
      cabinet_at: new Date(),
    });
    expect(both.cabinet?.seal?.length).toBeGreaterThan(0);
    expect(both.cabinet?.signature).toBeUndefined();
  });

  it("draws them on the certificate PDF", async () => {
    const stamps = await certificateStamps({
      oknha_by: oknha.user._id,
      oknha_at: new Date(),
      cabinet_user: cabinet.user._id,
      cabinet_at: new Date(),
    });
    const plain = await buildHalalCertificatePdf(CONFIREL_SAMPLE);
    const stamped = await buildHalalCertificatePdf({ ...CONFIREL_SAMPLE, stamps });
    expect(stamped.subarray(0, 4).toString()).toBe("%PDF");
    expect(stamped.length).toBeGreaterThan(plain.length);
  });
});
