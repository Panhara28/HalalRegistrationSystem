import { Document, model, Schema } from "mongoose";

export interface IVillage {
  code: string;
  name_kh: string;
  name_en: string;
  desc_kh?: string;
  desc_en?: string;
  parent_code: string;
}
export type VillageDocument = Document & IVillage;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name_kh: { type: String, required: true },
    name_en: { type: String, required: true },
    desc_kh: { type: String },
    desc_en: { type: String },
    parent_code: { type: String, required: true },
  },
  { timestamps: true },
);

export default model<VillageDocument>("villages", schema, "villages");
