import { Request, Response } from "express";
import { FilterQuery, isValidObjectId } from "mongoose";
import DepartmentModel from "../../models/department.model";
import UserModel, { UserDocument } from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { ROLES } from "../../utils/constants";

// list departments (for Allocate picker)
export const list = async (_req: Request, res: Response) => {
  const data = await DepartmentModel.find({ is_active: true }).sort({ name_en: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};

// list officers for the Assign picker. Admin-intake model: an assignee is
// always an active *reviewer* in the target department (an administrator is
// never an assignable officer). Self is included so a reviewer can claim a
// case in their own department.
//   - admin  : reviewers in ?department_id (the record's department).
//   - reviewer: reviewers in the caller's own department; ?department_id is
//              ignored (it can only ever be their own department anyway).
// ?role=halal_expert switches to a different, un-scoped list — Halal
// Experts aren't tied to a department (see APP_STATUS.EXPERT_REVIEW), so
// every active one is returned regardless of caller/department.
export const listOfficersByDepartment = async (req: Request, res: Response) => {
  try {
    const loginUser = req.loginUser!;
    const isAdmin = loginUser.role === ROLES.ADMIN;

    if (req.query.role === ROLES.HALAL_EXPERT) {
      const data = await UserModel.find({ is_active: true, role: ROLES.HALAL_EXPERT })
        .select("-password")
        .sort({ first_name_en: 1 })
        .lean();
      return CommonUtil.success(res, "Success", data);
    }

    const filter: FilterQuery<UserDocument> = { is_active: true, role: ROLES.REVIEWER };

    if (isAdmin) {
      const requested = req.query.department_id as string | undefined;
      if (requested && isValidObjectId(requested)) filter.department = requested;
    } else {
      const ownDept = loginUser.department
        ? String(loginUser.department._id || loginUser.department)
        : null;
      if (!ownDept) return CommonUtil.success(res, "Success", []);
      filter.department = ownDept;
    }

    const data = await UserModel.find(filter).select("-password").sort({ first_name_en: 1 }).lean();
    return CommonUtil.success(res, "Success", data);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
