import fs from "fs";
import path from "path";
import { Readable } from "stream";
import mongoose from "mongoose";
import type { IFile } from "../models/file.model";

// Where uploaded files live.
//
// "gridfs" (default) keeps them in MongoDB. The deployed container has a
// read-only filesystem whose only writable path is a small in-memory /tmp
// that is wiped on every deploy, and the app runs on several servers — so a
// local directory loses files and is never shared. The database is the one
// store every instance already has, and it is covered by the same backups.
//
// "disk" writes to UPLOAD_DIR and is only suitable for a single machine with
// a persistent directory. Files stored by either driver stay readable
// whichever one is currently selected.
export type StorageDriver = "gridfs" | "disk";

export const storageDriver: StorageDriver = process.env.FILE_STORAGE === "disk" ? "disk" : "gridfs";

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "uploads" });
}

export async function storeFile(
  tempPath: string,
  filename: string,
  mimetype: string,
): Promise<Pick<IFile, "storage" | "storage_id" | "path">> {
  if (storageDriver === "disk") {
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const destPath = path.join(UPLOAD_DIR, filename);
    await fs.promises.copyFile(tempPath, destPath);
    return { storage: "disk", storage_id: null, path: destPath };
  }

  const upload = bucket().openUploadStream(filename, { contentType: mimetype });
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(tempPath)
      .on("error", reject)
      .pipe(upload)
      .on("error", reject)
      .on("finish", resolve);
  });
  return { storage: "gridfs", storage_id: upload.id as mongoose.Types.ObjectId, path: null };
}

// Returns null when the stored bytes are gone (e.g. a disk file from before
// the move to GridFS that did not survive a redeploy).
export async function openFile(file: IFile): Promise<Readable | null> {
  if (file.storage === "gridfs" && file.storage_id) {
    const found = await bucket().find({ _id: file.storage_id }).limit(1).hasNext();
    return found ? bucket().openDownloadStream(file.storage_id) : null;
  }
  if (file.path && fs.existsSync(file.path)) {
    return fs.createReadStream(file.path);
  }
  return null;
}
