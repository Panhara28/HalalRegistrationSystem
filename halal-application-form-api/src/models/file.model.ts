import { Document, model, Schema, Types } from "mongoose";

// Shared uploaded-file shape for both applications and requests — response
// shape must match external app's UploadedFile: {_id, key, filename,
// original_name}.
export interface IFile {
  key: string;
  filename: string;
  original_name: string;
  // Set for "disk" files only.
  path?: string | null;
  // Which driver holds the bytes (utils/file-storage.ts). Files from before
  // this field existed are on disk.
  storage?: "disk" | "gridfs" | "moc";
  storage_id?: Types.ObjectId | null;
  // "moc" files: the media slug in MOC Object Storage (used to download it).
  remote_id?: string | null;
  mimetype?: string;
  size?: number;
  single_id?: string | null;
  tag?: string | null;
  // Who uploaded it — the download endpoint only serves an applicant their
  // own files. null on files from before this field existed; run
  // `npm run migrate:file-owners` once to fill those in.
  uploaded_by?: Types.ObjectId | null;
  uploaded_by_kind?: "applicant" | "user" | null;
}

export type FileDocument = Document & IFile;

const schema = new Schema(
  {
    key: { type: String, default: null },
    filename: { type: String, required: true },
    original_name: { type: String, required: true },
    path: { type: String, default: null },
    storage: { type: String, enum: ["disk", "gridfs", "moc"], default: "disk" },
    storage_id: { type: Schema.Types.ObjectId, default: null },
    remote_id: { type: String, default: null },
    mimetype: { type: String },
    size: { type: Number },
    single_id: { type: String, default: null },
    tag: { type: String, default: null },
    uploaded_by: { type: Schema.Types.ObjectId, default: null, index: true },
    uploaded_by_kind: { type: String, enum: ["applicant", "user", null], default: null },
  },
  { timestamps: true },
);

export default model<FileDocument>("files", schema, "files");
