import { Request, Response } from "express";
import { FilterQuery } from "mongoose";
import UserModel from "../../models/user.model";
import RoleModel, {
  IModulePermission,
  PERMISSION_MODULES,
  RoleDocument,
} from "../../models/role.model";
import CommonUtil from "../../utils/common";
import { containsText } from "../../utils/search";

// Coarse route-level access runs on the hardcoded User.role enum
// ("admin"|"reviewer"|"halal_expert") via authorized_roles on each route —
// see utils/route-applier.ts. This Roles collection is that same enum's
// display/config catalog for the admin "Role & Permission" page, EXCEPT for
// the "Approval" row, which utils/approval-permissions.ts reads live and
// actually enforces on every tracking action. See models/role.model.ts.
export const list = async (req: Request, res: Response) => {
  try {
    const search = containsText(req.query.search);
    const condition: FilterQuery<RoleDocument> = {};
    if (search) condition.name = search;

    const [roles, counts] = await Promise.all([
      RoleModel.find(condition).sort({ name: 1 }).lean(),
      UserModel.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    ]);
    const countByRole: Record<string, number> = {};
    for (const c of counts) countByRole[c._id] = c.count;

    const data = roles.map((role) => ({ ...role, userCount: countByRole[role.key] || 0 }));
    return CommonUtil.success(res, "Success", data);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Creates a Role document. Its key is derived from the name using the same
// snake_case convention as the hardcoded User.role enum ("admin", "reviewer",
// "halal_expert" — see models/user.model.ts) so that typing e.g. "Halal
// Expert" here produces "halal_expert" and actually matches an existing
// enum value's Approval-permission lookup (utils/approval-permissions.ts).
// A role whose key doesn't match any enum value is still created, but stays
// inert config data until that enum (and every route's authorized_roles) is
// extended to recognize it — same as before, just no longer the *only*
// possible outcome for every name.
export const create = async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name || !String(name).trim()) return CommonUtil.fail(res, -1, "Role name is required.");

    const key = String(name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/(^_|_$)/g, "");
    if (!key)
      return CommonUtil.fail(res, -1, "Role name must contain at least one letter or number.");

    const existing = await RoleModel.findOne({ key });
    if (existing) return CommonUtil.fail(res, -1, "A role with this name already exists.");

    const permissions = PERMISSION_MODULES.map((module) =>
      module === "Approval"
        ? { module, allocate: false, assign: false, approve: false, reject: false, return: false }
        : { module, create: false, read: false, update: false, delete: false },
    );
    const role = await RoleModel.create({
      key,
      name: String(name).trim(),
      description: description || "",
      permissions,
    });

    return CommonUtil.success(res, "Role created.", role);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getById = async (req: Request, res: Response) => {
  try {
    const role = await RoleModel.findById(req.params.id).lean();
    if (!role) return CommonUtil.fail(res, 0, "Role not found");
    return CommonUtil.success(res, "Success", role);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const updateDetails = async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name) return CommonUtil.fail(res, -1, "Role name is required.");

    const role = await RoleModel.findByIdAndUpdate(
      req.params.id,
      { $set: { name, description: description || "" } },
      { new: true },
    );
    if (!role) return CommonUtil.fail(res, 0, "Role not found");
    return CommonUtil.success(res, "Role details saved.", role);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const updatePermissions = async (req: Request, res: Response) => {
  try {
    const { permissions } = req.body;
    if (!Array.isArray(permissions))
      return CommonUtil.fail(res, -1, "permissions must be an array.");

    const sanitized = permissions
      .filter((p: IModulePermission) => PERMISSION_MODULES.includes(p?.module))
      .map((p: IModulePermission) =>
        p.module === "Approval"
          ? {
              module: p.module,
              allocate: Boolean(p.allocate),
              assign: Boolean(p.assign),
              approve: Boolean(p.approve),
              reject: Boolean(p.reject),
              return: Boolean(p.return),
            }
          : {
              module: p.module,
              create: Boolean(p.create),
              read: Boolean(p.read),
              update: Boolean(p.update),
              delete: Boolean(p.delete),
            },
      );

    const role = await RoleModel.findByIdAndUpdate(
      req.params.id,
      { $set: { permissions: sanitized } },
      { new: true },
    );
    if (!role) return CommonUtil.fail(res, 0, "Role not found");
    return CommonUtil.success(res, "Permissions saved.", role);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Deleting only removes this Role document's name/description/matrix —
// it can never delete the underlying "admin"/"reviewer" enum value
// itself (that's hardcoded in models/user.model.ts and every route's
// authorized_roles). Users keep working under their existing role
// string either way; deleting just removes this row's display data
// (name/description/matrix) from the Role & Permission page. No
// in-use guard: with only two roles covering every account, both can
// never reach zero users at once, so a "blocked while in use" rule
// would make deletion permanently impossible here.
export const remove = async (req: Request, res: Response) => {
  try {
    const role = await RoleModel.findById(req.params.id);
    if (!role) return CommonUtil.fail(res, 0, "Role not found");

    await role.deleteOne();
    return CommonUtil.success(res, "Role deleted.", null);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
