import { Document, model, Schema } from "mongoose";

export interface IProvince {
  code: string;
  name_kh: string;
  name_en: string;
  desc_kh?: string;
  desc_en?: string;
}
export type ProvinceDocument = Document & IProvince;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name_kh: { type: String, required: true },
    name_en: { type: String, required: true },
    desc_kh: { type: String },
    desc_en: { type: String },
  },
  { timestamps: true },
);

export default model<ProvinceDocument>("provinces", schema, "provinces");
