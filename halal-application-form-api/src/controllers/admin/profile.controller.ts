import { Request, Response } from "express";
import bcrypt from "bcrypt";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { passwordProblem } from "../../utils/password";

// Self-service profile for the signed-in internal user (admin/reviewer).
// Distinct from /admin/administrators/:id, which is the admin-only directory.

export const getProfile = async (req: Request, res: Response) => {
  try {
    const user = await UserModel.findById(req.loginUser!._id)
      .select("-password")
      .populate("department")
      .lean();
    if (!user) return CommonUtil.fail(res, 0, "Not found");
    return CommonUtil.success(res, "Success", user);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Name / phone / gender only. Email, username, role and department are
// managed by an admin (see administrator.controller.ts), not self-editable.
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const { first_name_en, last_name_en, first_name_kh, last_name_kh, phone_number, gender } =
      req.body;

    const set: Record<string, unknown> = {};
    if (first_name_en !== undefined) set.first_name_en = first_name_en;
    if (last_name_en !== undefined) set.last_name_en = last_name_en;
    if (first_name_kh !== undefined) set.first_name_kh = first_name_kh;
    if (last_name_kh !== undefined) set.last_name_kh = last_name_kh;
    if (phone_number !== undefined) set.phone_number = phone_number;
    if (gender !== undefined) set.gender = gender;

    if (set.first_name_en === "" || set.last_name_en === "") {
      return CommonUtil.fail(res, 0, "First name and last name are required.");
    }

    const updated = await UserModel.findByIdAndUpdate(
      req.loginUser!._id,
      { $set: set },
      { new: true },
    )
      .select("-password")
      .populate("department")
      .lean();
    if (!updated) return CommonUtil.fail(res, 0, "Not found");
    return CommonUtil.success(res, "Profile updated", updated);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const changePassword = async (req: Request, res: Response) => {
  try {
    const { current_password, new_password } = req.body;
    const problem = passwordProblem(new_password);
    if (problem) return CommonUtil.fail(res, 0, problem);

    const user = await UserModel.findById(req.loginUser!._id).select("+password");
    if (!user || !user.password) return CommonUtil.fail(res, 0, "Not found");

    const matched = await bcrypt.compare(String(current_password || ""), user.password);
    if (!matched) return CommonUtil.fail(res, 0, "Current password is incorrect");

    user.password = await bcrypt.hash(new_password, 10);
    await user.save();
    return CommonUtil.success(res, "Password changed successfully", null);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
