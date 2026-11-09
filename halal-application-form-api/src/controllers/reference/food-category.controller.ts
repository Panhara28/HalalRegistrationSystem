import { Request, Response } from "express";
import FoodCategoryModel from "../../models/food-category.model";
import CommonUtil from "../../utils/common";
import { anyFieldContains } from "../../utils/search";
import { pageOf } from "../../utils/paging";
import { FOOD_CATEGORY_BUSINESS_TYPES } from "../../utils/constants";

function parseBusinessTypes(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : [];
  return raw
    .map((v) => String(v))
    .filter((v): v is (typeof FOOD_CATEGORY_BUSINESS_TYPES)[number] =>
      (FOOD_CATEGORY_BUSINESS_TYPES as readonly string[]).includes(v),
    );
}

// Read-only reference list for the admin's Codex Management page — the
// Codex STAN 192 (Annex B) food category tree, seeded by
// migrations/20261019000000-seed-codex-food-categories.js. ?search= matches
// the code or either language name; ?top_code= narrows to one level-1
// branch's descendants.
export const list = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = pageOf(req, 50);
    const topCode = req.query.top_code as string | undefined;

    const filter: Record<string, unknown> = {};
    if (topCode) filter.top_code = topCode;
    Object.assign(filter, anyFieldContains(req.query.search, ["code", "name_en", "name_kh"]) || {});

    const [items, total] = await Promise.all([
      FoodCategoryModel.find(filter).sort({ sort_order: 1 }).skip(skip).limit(limit).lean(),
      FoodCategoryModel.countDocuments(filter),
    ]);

    return CommonUtil.success(res, "Success", { items, total, page, limit });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Applicant-facing: just the level-1 (parent) categories, for the "Food
// category" select on the request form's Type of Business step. Children are
// never returned here.
export const listParents = async (_req: Request, res: Response) => {
  try {
    const items = await FoodCategoryModel.find({ level: 1 })
      .sort({ sort_order: 1 })
      .select("code name_en name_kh business_types")
      .lean();
    return CommonUtil.success(res, "Success", items);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin-only: add a new category. level/top_code are derived from
// `parent_code` (omit it for a new top-level, level-1 category) rather
// than taken from the client, so the tree can't be left inconsistent.
// is_leaf isn't meaningful to set here — the tree view derives "Leaf" vs
// "Group" from whether anything else has this code as its parent — but the
// field still exists on older rows, so new ones start true and the parent
// (if any) is flipped to false below.
export const create = async (req: Request, res: Response) => {
  try {
    const code = String(req.body.code ?? "").trim();
    const name_en = String(req.body.name_en ?? "").trim();
    const name_kh = String(req.body.name_kh ?? "").trim();
    const parentCode = req.body.parent_code ? String(req.body.parent_code).trim() : null;
    const business_types = parseBusinessTypes(req.body.business_types);

    if (!code) return CommonUtil.fail(res, -1, "Code is required.");
    if (!name_en) return CommonUtil.fail(res, -1, "Name (English) is required.");

    const existing = await FoodCategoryModel.findOne({ code }).lean();
    if (existing) return CommonUtil.fail(res, -1, "A category with this code already exists.");

    let level = 1;
    let top_code = code;
    if (parentCode) {
      const parent = await FoodCategoryModel.findOne({ code: parentCode });
      if (!parent) return CommonUtil.fail(res, -1, "Parent category not found.");
      level = parent.level + 1;
      top_code = parent.top_code;
      if (parent.is_leaf) {
        parent.is_leaf = false;
        await parent.save();
      }
    }

    const siblingCount = await FoodCategoryModel.countDocuments({ parent_code: parentCode });

    const created = await FoodCategoryModel.create({
      code,
      name_en,
      name_kh: name_kh || undefined,
      level,
      parent_code: parentCode,
      top_code,
      is_leaf: true,
      sort_order: siblingCount + 1,
      business_types,
    });

    return CommonUtil.success(res, "Category created.", created);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin-only: edit a category's names and business types. The code itself,
// and its place in the tree (parent_code/level/top_code), are immutable
// here — reparenting would mean recomputing every descendant's level and
// top_code, which isn't needed for what this page actually asks for.
export const update = async (req: Request, res: Response) => {
  try {
    const existing = await FoodCategoryModel.findById(req.params.id);
    if (!existing) return CommonUtil.fail(res, 0, "Category not found.");

    if (req.body.name_en !== undefined) {
      const name_en = String(req.body.name_en).trim();
      if (!name_en) return CommonUtil.fail(res, -1, "Name (English) is required.");
      existing.name_en = name_en;
    }
    if (req.body.name_kh !== undefined) {
      existing.name_kh = String(req.body.name_kh).trim() || undefined;
    }
    if (req.body.business_types !== undefined) {
      existing.business_types = parseBusinessTypes(req.body.business_types);
    }

    await existing.save();
    return CommonUtil.success(res, "Category updated.", existing);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
