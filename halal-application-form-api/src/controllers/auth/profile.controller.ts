import { Request, Response } from "express";
import bcrypt from "bcrypt";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { passwordProblem } from "../../utils/password";
import { normalizePhone } from "../../utils/sms";

export const getProfile = async (req: Request, res: Response) => {
  try {
    const applicant = await ApplicantModel.findById(req.applicant?._id);
    if (!applicant) return CommonUtil.fail(res, 0, "Not found");
    const { password: _password, ...data } = applicant.toObject();
    return res.json({ status: 1, data });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const { first_name_en, last_name_en, first_name_kh, last_name_kh, email, mobile_phone } =
      req.body;

    if (email) {
      const existing = await ApplicantModel.findOne({ email, _id: { $ne: req.applicant?._id } });
      if (existing) return CommonUtil.fail(res, 0, "Email is already taken");
    }

    // The phone is where the registration code and notification texts go: it must
    // be a real number, saved in the same form as at registration.
    const changes: Record<string, unknown> = {
      first_name_en,
      last_name_en,
      first_name_kh,
      last_name_kh,
      email,
    };
    const current = await ApplicantModel.findById(req.applicant?._id).select("mobile_phone");
    // The form sends the saved number back on every save: only a changed one is checked.
    if (
      typeof mobile_phone === "string" &&
      mobile_phone.trim() !== "" &&
      mobile_phone.trim() !== (current?.mobile_phone ?? "")
    ) {
      const phone = normalizePhone(mobile_phone);
      if (!phone) return CommonUtil.fail(res, 0, "Enter a valid mobile phone number");
      changes.mobile_phone = phone;
    }
    for (const key of Object.keys(changes)) if (changes[key] === undefined) delete changes[key];

    const updated = await ApplicantModel.findByIdAndUpdate(
      req.applicant?._id,
      { $set: changes },
      { new: true },
    );
    if (!updated) return CommonUtil.fail(res, 0, "Not found");
    const { password: _password, ...data } = updated.toObject();
    return res.json({ status: 1, message: "Profile updated", data });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const changePassword = async (req: Request, res: Response) => {
  try {
    const { current_password, new_password } = req.body;
    const problem = passwordProblem(new_password);
    if (problem) return CommonUtil.fail(res, 0, problem);
    if (typeof current_password !== "string")
      return CommonUtil.fail(res, 0, "Current password is incorrect");
    const applicant = await ApplicantModel.findById(req.applicant?._id).select("+password");
    if (!applicant || !applicant.password) return CommonUtil.fail(res, 0, "Not found");

    const matched = await bcrypt.compare(current_password, applicant.password);
    if (!matched) return CommonUtil.fail(res, 0, "Current password is incorrect");

    applicant.password = await bcrypt.hash(new_password, 10);
    await applicant.save();
    return res.json({ status: 1, message: "Password changed successfully" });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
