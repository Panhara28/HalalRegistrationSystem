import UserModel from "../models/user.model";
import FileModel from "../models/file.model";
import SignatureSealModel from "../models/signature-seal.model";
import { openFile } from "./file-storage";
import type { CertificateStamps, StampImages } from "../documents/halal-certificate.document";

// The signature and seal images that go on a certificate: the President of
// HICIRAC's (Oknha Expert) once they have approved it, the Minister of Commerce,
// Chairman of CHSC's (Cabinet) once they have. Each is the newest signature /
// seal record kept for the user who approved (Signature and Seal pages).

async function bytesOf(fileId: unknown): Promise<Buffer | undefined> {
  if (!fileId) return undefined;
  const file = await FileModel.findById(fileId).lean();
  if (!file) return undefined;
  const stream = await openFile(file);
  if (!stream) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

async function imagesOf(userId: unknown): Promise<StampImages | undefined> {
  if (!userId) return undefined;
  const [signature, seal] = await Promise.all([
    SignatureSealModel.findOne({ person: userId, signature_file: { $ne: null } })
      .sort({ updatedAt: -1 })
      .select("signature_file")
      .lean(),
    SignatureSealModel.findOne({ person: userId, seal_file: { $ne: null } })
      .sort({ updatedAt: -1 })
      .select("seal_file")
      .lean(),
  ]);
  const user = await UserModel.findById(userId)
    .select("first_name_en last_name_en first_name_kh last_name_kh")
    .lean();
  const join = (a?: string | null, b?: string | null) => [a, b].filter(Boolean).join(" ").trim();
  const images: StampImages = {
    signature: await bytesOf(signature?.signature_file),
    seal: await bytesOf(seal?.seal_file),
    nameKh: join(user?.first_name_kh, user?.last_name_kh) || undefined,
    nameEn: join(user?.first_name_en, user?.last_name_en) || undefined,
  };
  return images.signature || images.seal || images.nameKh || images.nameEn ? images : undefined;
}

export async function certificateStamps(
  approval:
    | {
        oknha_by?: unknown;
        oknha_at?: Date | null;
        cabinet_user?: unknown;
        cabinet_at?: Date | null;
      }
    | null
    | undefined,
): Promise<CertificateStamps> {
  return {
    oknha: approval?.oknha_at ? await imagesOf(approval.oknha_by) : undefined,
    cabinet: approval?.cabinet_at ? await imagesOf(approval.cabinet_user) : undefined,
  };
}
