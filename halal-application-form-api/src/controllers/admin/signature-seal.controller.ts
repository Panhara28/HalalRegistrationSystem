import { Request, Response } from "express";
import mongoose from "mongoose";
import FileModel from "../../models/file.model";
import SignatureSealModel from "../../models/signature-seal.model";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { pageOf } from "../../utils/paging";
import { anyFieldContains } from "../../utils/search";
import { getValueForNextSequence, pad } from "../../utils/utils";

const PEOPLE = "first_name_en last_name_en first_name_kh last_name_kh";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// A signature / seal must be an image the caller uploaded (POST
// /files/upload-document). Returns the file id, null for "none", skip when the
// field was not sent, or an error.
type ImageResult = { skip: true } | { id: mongoose.Types.ObjectId | null } | { error: string };

async function imageFile(value: unknown, label: string): Promise<ImageResult> {
  if (value === undefined) return { skip: true };
  if (value === null || value === "") return { id: null };
  if (!mongoose.isValidObjectId(value)) return { error: `${label} is not a valid file.` };
  const file = await FileModel.findById(value).select("mimetype").lean();
  if (!file || !IMAGE_TYPES.includes(String(file.mimetype))) {
    return { error: `${label} must be a PNG, JPG or WEBP image.` };
  }
  return { id: file._id };
}

// The name stored on a record: the selected user's English name (Khmer if that is all
// they have).
async function personOf(value: unknown) {
  if (!mongoose.isValidObjectId(value)) return null;
  const user = await UserModel.findById(value).select(PEOPLE).lean();
  if (!user) return null;
  const en = [user.first_name_en, user.last_name_en].filter(Boolean).join(" ").trim();
  const kh = [user.first_name_kh, user.last_name_kh].filter(Boolean).join(" ").trim();
  return { id: user._id, name: en || kh };
}

// The users the "Name of the person" drop-down chooses from.
export const people = async (_req: Request, res: Response) => {
  try {
    const users = await UserModel.find({ is_active: { $ne: false } })
      .select(`${PEOPLE} role`)
      .sort({ first_name_en: 1, last_name_en: 1 })
      .lean();
    return CommonUtil.success(res, "Success", users);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const list = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = pageOf(req, 20);
    // ?kind=signature / ?kind=seal: only the records that have that image.
    const kind =
      req.query.kind === "seal"
        ? "seal_file"
        : req.query.kind === "signature"
          ? "signature_file"
          : null;
    const filter = {
      ...(anyFieldContains(req.query.search, ["person_name", "seal_no"]) ?? {}),
      ...(kind ? { [kind]: { $ne: null } } : {}),
    };
    const [items, total] = await Promise.all([
      SignatureSealModel.find(filter)
        .populate("created_by", PEOPLE)
        .populate("updated_by", PEOPLE)
        .populate("signature_file", "original_name mimetype")
        .populate("seal_file", "original_name mimetype")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SignatureSealModel.countDocuments(filter),
    ]);
    return CommonUtil.success(res, "Success", { items, total, page, limit });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const create = async (req: Request, res: Response) => {
  try {
    const person = await personOf(req.body.person_id);
    if (!person) return CommonUtil.fail(res, -1, "Select the person from the list.");

    const signature = await imageFile(req.body.signature_file, "The signature");
    if ("error" in signature) return CommonUtil.fail(res, -1, signature.error);
    const seal = await imageFile(req.body.seal_file, "The seal");
    if ("error" in seal) return CommonUtil.fail(res, -1, seal.error);
    const signatureId = "id" in signature ? signature.id : null;
    const sealId = "id" in seal ? seal.id : null;
    if (!signatureId && !sealId) {
      return CommonUtil.fail(res, -1, "Upload a signature, a seal, or both.");
    }

    const seq = await getValueForNextSequence("signature_seal");
    const created = await SignatureSealModel.create({
      seal_no: `SS-${pad(seq, 4)}`,
      person_name: person.name,
      person: person.id,
      signature_file: signatureId,
      seal_file: sealId,
      created_by: req.loginUser!._id,
      updated_by: req.loginUser!._id,
    });
    return CommonUtil.success(res, "Signature and seal saved.", created);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return CommonUtil.fail(res, 0, "Not found.");
    const existing = await SignatureSealModel.findById(req.params.id);
    if (!existing) return CommonUtil.fail(res, 0, "Not found.");

    if (req.body.person_id !== undefined) {
      const person = await personOf(req.body.person_id);
      if (!person) return CommonUtil.fail(res, -1, "Select the person from the list.");
      existing.person_name = person.name;
      existing.person = person.id;
    }
    const signature = await imageFile(req.body.signature_file, "The signature");
    if ("error" in signature) return CommonUtil.fail(res, -1, signature.error);
    const seal = await imageFile(req.body.seal_file, "The seal");
    if ("error" in seal) return CommonUtil.fail(res, -1, seal.error);
    if ("id" in signature) existing.signature_file = signature.id;
    if ("id" in seal) existing.seal_file = seal.id;
    if (!existing.signature_file && !existing.seal_file) {
      return CommonUtil.fail(res, -1, "Keep a signature, a seal, or both.");
    }

    existing.updated_by = req.loginUser!._id;
    await existing.save();
    return CommonUtil.success(res, "Signature and seal updated.", existing);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
