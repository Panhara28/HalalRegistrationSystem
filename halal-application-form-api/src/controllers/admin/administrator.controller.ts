import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { FilterQuery } from "mongoose";
import UserModel, { UserDocument } from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { passwordProblem } from "../../utils/password";
import { anyFieldContains } from "../../utils/search";

// Admin-role directory for the admin "All Administrators" page —
// unlike GET /admin/users (the Assign picker, which lists reviewers
// within a department), this is unscoped by department and includes
// inactive accounts. Defaults to role: "admin" only, but accepts
// ?role=reviewer or ?role=all so a reviewer can be found and have
// their role changed (see updateRole) — e.g. to empty out a Role
// document's userCount so it becomes deletable on the Role &
// Permission page.
export const list = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const roleFilter = (req.query.role as string) || "admin";

    const condition: FilterQuery<UserDocument> = {
      ...anyFieldContains(req.query.search, [
        "email",
        "username",
        "first_name_en",
        "last_name_en",
        "first_name_kh",
        "last_name_kh",
      ]),
    };
    if (roleFilter !== "all") condition.role = roleFilter;

    const total = await UserModel.countDocuments(condition);
    const administrators = await UserModel.find(condition)
      .select("-password")
      .populate("department")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { administrators, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Create User (Create User page). Defaults to role: "admin" but
// accepts "reviewer" too, with an optional department (relevant for
// reviewers — see Allocate/Assign scoping in application/request
// tracking controllers).
export const create = async (req: Request, res: Response) => {
  try {
    const {
      first_name_en,
      last_name_en,
      username,
      email,
      password,
      phone_number,
      is_active,
      role,
      department,
    } = req.body;

    if (!first_name_en || !last_name_en || !username || !email || !password) {
      return CommonUtil.fail(
        res,
        -1,
        "First name, last name, username, email, and password are required.",
      );
    }
    const problem = passwordProblem(password);
    if (problem) return CommonUtil.fail(res, -1, problem);
    const resolvedRole = ["reviewer", "halal_expert", "oknha_expert", "cabinet"].includes(role)
      ? role
      : "admin";

    const existing = await UserModel.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      return CommonUtil.fail(res, -1, "Email or username is already taken.");
    }

    const hashed = await bcrypt.hash(password, 10);
    const created = await UserModel.create({
      first_name_en,
      last_name_en,
      username,
      email,
      password: hashed,
      phone_number: phone_number || null,
      role: resolvedRole,
      department: department || null,
      is_active: is_active !== false,
    });

    const { password: _password, ...administrator } = created.toObject();

    return CommonUtil.success(res, "Administrator created.", administrator);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getById = async (req: Request, res: Response) => {
  try {
    const administrator = await UserModel.findById(req.params.id)
      .select("-password")
      .populate("department")
      .lean();
    if (!administrator) return CommonUtil.fail(res, 0, "Administrator not found");
    return CommonUtil.success(res, "Success", administrator);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Changes a user's role (admin.model.ts's User.role enum is only
// "admin"|"reviewer", so this is a two-way toggle, not a free-form
// assignment) — this is what lets a role's userCount on the Role &
// Permission page actually reach 0, so Delete there can unlock.
export const updateRole = async (req: Request, res: Response) => {
  try {
    const { role } = req.body;
    if (!["admin", "reviewer", "halal_expert", "oknha_expert", "cabinet"].includes(role)) {
      return CommonUtil.fail(
        res,
        -1,
        'role must be "admin", "reviewer", "halal_expert", "oknha_expert", or "cabinet".',
      );
    }

    const loginUser = req.loginUser!;
    if (String(loginUser._id) === String(req.params.id) && role !== "admin") {
      return CommonUtil.fail(res, -1, "You cannot change your own role away from admin.");
    }

    const administrator = await UserModel.findByIdAndUpdate(
      req.params.id,
      { $set: { role } },
      { new: true },
    )
      .select("-password")
      .populate("department");
    if (!administrator) return CommonUtil.fail(res, 0, "Administrator not found");

    return CommonUtil.success(res, "Role updated.", administrator);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
