import { Request, Response } from "express";
import bcrypt from "bcrypt";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { releaseCooldown } from "../../utils/sms";
import { passwordProblem } from "../../utils/password";
import { findVerifiedByPhone, issueOtp, otpProblem } from "./register.controller";

// Password recovery by phone: a code is texted to the phone on the account, and
// entering it with a new password resets the password.
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const found = await findVerifiedByPhone(req.body.phone);
    // An unknown or unverified phone gets the same answer as a known one, so this
    // can't be used to find out who is registered. A malformed number is still
    // told so.
    if (!found.ok) {
      if (found.problem.startsWith("Enter")) return CommonUtil.fail(res, -1, found.problem);
      return res.json({ status: 1, message: "If the phone matches an account, a code was sent." });
    }
    const otp = await issueOtp(found.phone);
    if (!otp.fields) return CommonUtil.fail(res, -1, otp.problem);
    await ApplicantModel.updateOne(
      { _id: found.applicant._id },
      { $set: { ...otp.fields, otp_attempts: 0 } },
    );
    return res.json({ status: 1, message: "A code was sent.", ...otp.reply });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const resetForgotPassword = async (req: Request, res: Response) => {
  try {
    const { otp, new_password } = req.body;
    if ((typeof otp !== "string" && typeof otp !== "number") || typeof new_password !== "string") {
      return CommonUtil.fail(res, -1, "Code and new password are required.");
    }
    const problem = passwordProblem(new_password);
    if (problem) return CommonUtil.fail(res, -1, problem);

    const found = await findVerifiedByPhone(req.body.phone);
    if (!found.ok)
      return CommonUtil.fail(res, -1, "This code has expired. Please ask for a new one.");
    const codeProblem = await otpProblem(found.applicant, otp, () =>
      ApplicantModel.updateOne({ _id: found.applicant._id }, { $inc: { otp_attempts: 1 } }),
    );
    if (codeProblem) return CommonUtil.fail(res, -1, codeProblem);

    found.applicant.password = await bcrypt.hash(new_password, 10);
    found.applicant.otp_code = null;
    found.applicant.otp_expires_at = null;
    found.applicant.otp_attempts = 0;
    await found.applicant.save();
    await releaseCooldown(found.phone);

    return CommonUtil.success(res, "Password reset successfully.");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
