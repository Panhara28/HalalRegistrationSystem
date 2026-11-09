import { Document, model, Schema, Types } from "mongoose";

// A person's signature and/or seal image, kept for the certificates. The ID
// (SS-0001, ...) is generated; created_by / updated_by are the staff users who
// added and last changed the record.
export interface ISignatureSeal {
  seal_no: string;
  person_name: string;
  // The staff user the signature / seal belongs to (person_name is their name).
  person?: Types.ObjectId | null;
  signature_file?: Types.ObjectId | null;
  seal_file?: Types.ObjectId | null;
  created_by?: Types.ObjectId | null;
  updated_by?: Types.ObjectId | null;
}

export type SignatureSealDocument = Document & ISignatureSeal;

const schema = new Schema<SignatureSealDocument>(
  {
    seal_no: { type: String, required: true, unique: true },
    person_name: { type: String, required: true, trim: true },
    person: { type: Schema.Types.ObjectId, ref: "users", default: null },
    signature_file: { type: Schema.Types.ObjectId, ref: "files", default: null },
    seal_file: { type: Schema.Types.ObjectId, ref: "files", default: null },
    created_by: { type: Schema.Types.ObjectId, ref: "users", default: null },
    updated_by: { type: Schema.Types.ObjectId, ref: "users", default: null },
  },
  { timestamps: true },
);

export default model<SignatureSealDocument>("signature_seals", schema, "signature_seals");
