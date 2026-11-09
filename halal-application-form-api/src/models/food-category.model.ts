import { Document, model, Schema } from "mongoose";
import { FOOD_CATEGORY_BUSINESS_TYPES } from "../utils/constants";

// Codex food category system (CODEX STAN 192, Annex B). Loaded by
// migrations/20261019000000-seed-codex-food-categories.js; staff can also
// add/edit entries from the admin's Codex Management page (see
// controllers/reference/food-category.controller.ts).
export interface IFoodCategory {
  code: string; // e.g. "01.6.2.1"
  name_en: string;
  name_kh?: string;
  level: number; // 1 = top-level ("01.0") … 4
  parent_code: string | null;
  top_code: string; // the level-1 category it belongs to, e.g. "01.0"
  is_leaf: boolean;
  sort_order: number;
  // Which kind(s) of business this category applies to — a category can
  // cover more than one, e.g. "01.0 Dairy products" being relevant to both
  // a Foods producer and a Services (e.g. catering) applicant.
  business_types: string[];
}
export type FoodCategoryDocument = Document & IFoodCategory;

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name_en: { type: String, required: true },
    name_kh: { type: String },
    level: { type: Number, required: true },
    parent_code: { type: String, default: null, index: true },
    top_code: { type: String, required: true },
    is_leaf: { type: Boolean, required: true },
    sort_order: { type: Number, required: true },
    business_types: {
      type: [String],
      enum: FOOD_CATEGORY_BUSINESS_TYPES,
      default: [],
    },
  },
  { timestamps: true },
);

export default model<FoodCategoryDocument>("food_categories", schema, "food_categories");
