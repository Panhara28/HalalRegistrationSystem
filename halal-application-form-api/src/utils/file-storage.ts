import fs from "fs";
import path from "path";
import { Readable } from "stream";
import type { ReadableStream as WebReadableStream } from "stream/web";
import mongoose from "mongoose";
import type { IFile } from "../models/file.model";

// Where uploaded files live.
//
// "moc" keeps them in MOC Object Storage (mos.moc.gov.kh), in the bucket of
// the MOC_STORAGE_* API key. Pongreay sets these variables when the project
// is connected to a MOC Object Storage store (Storage → MOC Integrations), so
// it is chosen automatically when they are present and FILE_STORAGE is unset.
//
// "gridfs" keeps them in MongoDB. The deployed container has a read-only
// filesystem whose only writable path is a small in-memory /tmp that is wiped
// on every deploy, and the app runs on several servers — so a local directory
// loses files and is never shared. The database is the one store every
// instance already has, and it is covered by the same backups.
//
// "disk" writes to UPLOAD_DIR and is only suitable for a single machine with
// a persistent directory. Files stored by any driver stay readable whichever
// one is currently selected (each file records where its bytes are).
export type StorageDriver = "gridfs" | "disk" | "moc";

/** MOC Object Storage key pair + bucket, or null when not configured. */
export function mocConfig() {
  const url = process.env.MOC_STORAGE_URL?.replace(/\/+$/, "");
  const accessKey = process.env.MOC_STORAGE_ACCESS_KEY;
  const secretKey = process.env.MOC_STORAGE_SECRET_KEY;
  const bucket = process.env.MOC_STORAGE_BUCKET;
  if (!url || !accessKey || !secretKey || !bucket) return null;
  return { url, accessKey, secretKey, bucket };
}

/** Read on every call, so a changed environment (and tests) take effect without a reload. */
export function storageDriver(): StorageDriver {
  const v = process.env.FILE_STORAGE;
  if (v === "disk" || v === "gridfs" || v === "moc") return v;
  return mocConfig() ? "moc" : "gridfs";
}

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

/** Requests to MOC Object Storage give up after this long (uploads are at most 10 MB). */
const MOC_TIMEOUT_MS = Number(process.env.MOC_STORAGE_TIMEOUT_MS) || 60_000;

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "uploads" });
}

function requireMoc() {
  const cfg = mocConfig();
  if (!cfg) {
    throw new Error(
      "FILE_STORAGE=moc needs MOC_STORAGE_URL, MOC_STORAGE_ACCESS_KEY, MOC_STORAGE_SECRET_KEY and MOC_STORAGE_BUCKET",
    );
  }
  return cfg;
}

const mocHeaders = (cfg: NonNullable<ReturnType<typeof mocConfig>>) => ({
  "x-access-key": cfg.accessKey,
  "x-secret-key": cfg.secretKey,
  "x-bucket-slug": cfg.bucket,
});

type MocUploadResponse = {
  uploads?: { slug?: string; id?: string }[];
  failures?: { filename?: string; reason?: string }[];
  message?: string;
};

/**
 * POST /api/external/upload (multipart field "files"). A file the server rejects (type, size, quota, virus scan) still
 * comes back as 201 with the reason in `failures`. Returns the media slug, the id used to download it later.
 */
async function mocUpload(tempPath: string, filename: string, mimetype: string): Promise<string> {
  const cfg = requireMoc();
  const form = new FormData();
  form.append(
    "files",
    new Blob([await fs.promises.readFile(tempPath)], { type: mimetype }),
    filename,
  );
  const res = await fetch(`${cfg.url}/api/external/upload`, {
    method: "POST",
    headers: mocHeaders(cfg),
    body: form,
    signal: AbortSignal.timeout(MOC_TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as MocUploadResponse;
  if (!res.ok) {
    throw new Error(
      `MOC Object Storage upload failed (${res.status}): ${body.message ?? res.statusText}`,
    );
  }
  const slug = body.uploads?.[0]?.slug ?? body.uploads?.[0]?.id;
  if (!slug) {
    const reason = body.failures?.[0]?.reason ?? "no file was stored";
    throw new Error(`MOC Object Storage rejected the file: ${reason}`);
  }
  return slug;
}

/** GET /api/external/download?mediaSlug=… as a stream, or null when the file is gone (404). */
async function mocDownload(slug: string): Promise<Readable | null> {
  const cfg = requireMoc();
  const res = await fetch(
    `${cfg.url}/api/external/download?mediaSlug=${encodeURIComponent(slug)}`,
    {
      headers: mocHeaders(cfg),
      signal: AbortSignal.timeout(MOC_TIMEOUT_MS),
    },
  );
  if (res.status === 404) return null;
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(`MOC Object Storage download failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return Readable.fromWeb(res.body as unknown as WebReadableStream);
}

export async function storeFile(
  tempPath: string,
  filename: string,
  mimetype: string,
): Promise<Pick<IFile, "storage" | "storage_id" | "path" | "remote_id">> {
  const driver = storageDriver();
  if (driver === "moc") {
    const slug = await mocUpload(tempPath, filename, mimetype);
    return { storage: "moc", storage_id: null, path: null, remote_id: slug };
  }

  if (driver === "disk") {
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const destPath = path.join(UPLOAD_DIR, filename);
    await fs.promises.copyFile(tempPath, destPath);
    return { storage: "disk", storage_id: null, path: destPath, remote_id: null };
  }

  const upload = bucket().openUploadStream(filename, { contentType: mimetype });
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(tempPath)
      .on("error", reject)
      .pipe(upload)
      .on("error", reject)
      .on("finish", resolve);
  });
  return {
    storage: "gridfs",
    storage_id: upload.id as mongoose.Types.ObjectId,
    path: null,
    remote_id: null,
  };
}

// Returns null when the stored bytes are gone (e.g. a disk file from before
// the move to GridFS that did not survive a redeploy).
export async function openFile(file: IFile): Promise<Readable | null> {
  if (file.storage === "moc" && file.remote_id) {
    return mocDownload(file.remote_id);
  }
  if (file.storage === "gridfs" && file.storage_id) {
    const found = await bucket().find({ _id: file.storage_id }).limit(1).hasNext();
    return found ? bucket().openDownloadStream(file.storage_id) : null;
  }
  if (file.path && fs.existsSync(file.path)) {
    return fs.createReadStream(file.path);
  }
  return null;
}
