import { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { pipeline } from "stream";
import crypto from "crypto";
import mongoose from "mongoose";
import FileModel from "../../models/file.model";
import CommonUtil from "../../utils/common";
import { MAX_UPLOAD_BYTES, UploadedFile } from "../../middleware/form-handlers";
import { openFile, storeFile } from "../../utils/file-storage";

const MAX_DOC_SIZE = 20 * 1024 * 1024; // 20 MB

// The only file types this system stores. The type is read from the file's
// own leading bytes — the Content-Type and filename sent by the client are
// attacker-controlled and are never trusted for this decision.
const TYPE_EXTENSIONS: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function detectType(filePath: string): string | null {
  const head = Buffer.alloc(12);
  const fd = fs.openSync(filePath, "r");
  try {
    fs.readSync(fd, head, 0, 12, 0);
  } finally {
    fs.closeSync(fd);
  }
  if (head.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (
    head.subarray(0, 4).toString("latin1") === "RIFF" &&
    head.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function removeTemp(file: UploadedFile | undefined) {
  if (file?.path) fs.unlink(file.path, () => undefined);
}

async function saveFile(
  req: Request,
  file: UploadedFile,
  tempPath: string,
  tag: string | null,
  mimetype: string,
) {
  const key = crypto.randomBytes(16).toString("hex");
  const filename = `${key}${TYPE_EXTENSIONS[mimetype]}`;
  const stored = await storeFile(tempPath, filename, mimetype);
  const owner = req.applicant ?? req.loginUser;
  return FileModel.create({
    key,
    filename,
    // Keep only the base name — it is echoed back in Content-Disposition.
    original_name: path.basename(String(file.name || filename)).slice(0, 255),
    ...stored,
    mimetype,
    size: file.size,
    tag,
    uploaded_by: owner?._id ?? null,
    uploaded_by_kind: req.applicant ? "applicant" : "user",
  });
}

async function handleUpload(
  req: Request,
  res: Response,
  maxSize: number,
  defaultTag: string | null,
) {
  const file: UploadedFile | undefined = req.body.file;
  try {
    const rawTag = req.body.tag;
    const tag = typeof rawTag === "string" && rawTag ? rawTag.slice(0, 100) : defaultTag;
    if (!file || !file.path) {
      return CommonUtil.fail(res, 0, "No file uploaded");
    }
    if (file.size > maxSize) {
      return CommonUtil.fail(
        res,
        0,
        `File size ${(file.size / 1024 / 1024).toFixed(1)} MB exceeds the ${maxSize / 1024 / 1024} MB limit.`,
      );
    }
    const mimetype = detectType(file.path);
    if (!mimetype) {
      return CommonUtil.fail(
        res,
        0,
        "File type is not allowed. Accepted types: PDF, JPEG, PNG, WEBP.",
      );
    }
    const created = await saveFile(req, file, file.path, tag, mimetype);
    return CommonUtil.success(res, "File uploaded", {
      _id: created._id,
      key: created.key,
      filename: created.filename,
      original_name: created.original_name,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  } finally {
    removeTemp(file);
  }
}

// Request / application attachments — PDF or image, up to 20 MB.
export const upload = (req: Request, res: Response) =>
  handleUpload(req, res, MAX_UPLOAD_BYTES, null);

// Identity / passport documents and audit evidence — PDF or image, up to 20 MB.
export const uploadDocument = (req: Request, res: Response) =>
  handleUpload(req, res, MAX_DOC_SIZE, "id_card_passport");

// Internal staff may open any file (they review every applicant's
// submission). An applicant may only open files they uploaded themselves —
// file ids appear in URLs and responses, so knowing an id must not be enough.
export const download = async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return CommonUtil.fail(res, 0, "File not found", null, 404);
    }
    const file = await FileModel.findById(req.params.id);
    if (!file) {
      return CommonUtil.fail(res, 0, "File not found", null, 404);
    }
    if (!req.loginUser) {
      const isOwner =
        !!req.applicant &&
        !!file.uploaded_by &&
        String(file.uploaded_by) === String(req.applicant._id);
      // Same response as a missing file, so ids can't be probed.
      if (!isOwner) return CommonUtil.fail(res, 0, "File not found", null, 404);
    }
    const stream = await openFile(file);
    if (!stream) {
      return CommonUtil.fail(res, 0, "File not found", null, 404);
    }
    res.attachment(file.original_name);
    if (file.mimetype) res.type(file.mimetype);
    if (file.size) res.setHeader("Content-Length", String(file.size));
    pipeline(stream, res, (error) => {
      if (error && !res.headersSent) CommonUtil.serverError(res, error);
    });
    return;
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
