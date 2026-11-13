import { Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { authDebugCodesEnabled } from "../../utils/config";
import { passwordProblem } from "../../utils/password";

// Same situation as register.controller.ts's OTP: no mailer wired up yet,
// so the reset token is handed back directly in the response
// (`reset_token_debug`) instead of emailed, and the frontend surfaces it
// like the OTP screen does. Returned only when AUTH_DEBUG_CODES=true
// (utils/config.ts): with it on, anyone who knows an applicant's email and
// name can reset their password, so it must stay off anywhere real
// applicants can reach. Swap for a real mailer once one exists.
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const MIN_USERNAME_LENGTH = 3;
// Only the SHA-256 of the token is stored, so a DB read can't yield usable tokens.
const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email, username } = req.body;
    if (typeof email !== "string" || typeof username !== "string" || !email || !username) {
      return CommonUtil.fail(res, -1, "Email and username are required.");
    }

    // Applicants have no username field of their own — this is a
    // lightweight identity check against their registered name rather
    // than a real account attribute, same spirit as a security
    // question. See applicant.model.ts.
    const suppliedUsername = username.replace(/\s+/g, "").toLowerCase();
    if (suppliedUsername.length < MIN_USERNAME_LENGTH) {
      return CommonUtil.fail(res, -1, "Email and username are required.");
    }

    const applicant = await ApplicantModel.findOne({ email });
    // Identical response whether or not the email exists or the name
    // matches, so the endpoint can't be used to discover registered emails.
    const genericOk = () =>
      res.json({
        status: 1,
        message: "If the details match an account, a reset code has been issued.",
      });
    if (!applicant) return genericOk();
    const fullName = `${applicant.first_name_en ?? ""}${applicant.last_name_en ?? ""}`
      .replace(/\s+/g, "")
      .toLowerCase();
    const registeredEmail = String(applicant.email).toLowerCase();
    const registeredUsername = String(applicant.username ?? "").toLowerCase();
    if (
      suppliedUsername !== fullName &&
      suppliedUsername !== registeredEmail &&
      !(registeredUsername && suppliedUsername === registeredUsername)
    ) {
      return genericOk();
    }

    const token = crypto.randomBytes(32).toString("hex");
    applicant.reset_password_token = hashToken(token);
    applicant.reset_password_expires_at = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await applicant.save();

    return res.json({
      status: 1,
      message: "Enter the reset code to continue.",
      ...(authDebugCodesEnabled ? { reset_token_debug: token } : {}),
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const resetForgotPassword = async (req: Request, res: Response) => {
  try {
    const { token, new_password } = req.body;
    // typeof check matters: a non-string token would be used as a query
    // operator below and match another applicant's pending reset.
    if (typeof token !== "string" || !token || !new_password) {
      return CommonUtil.fail(res, -1, "Token and new password are required.");
    }
    const problem = passwordProblem(new_password);
    if (problem) return CommonUtil.fail(res, -1, problem);

    const hashed = hashToken(token);
    const applicant = await ApplicantModel.findOne({ reset_password_token: hashed }).select(
      "+reset_password_token +reset_password_expires_at",
    );
    if (
      !applicant ||
      !applicant.reset_password_expires_at ||
      applicant.reset_password_expires_at.getTime() < Date.now()
    ) {
      return CommonUtil.fail(res, -1, "This reset link is invalid or has expired.");
    }

    applicant.password = await bcrypt.hash(new_password, 10);
    applicant.reset_password_token = null;
    applicant.reset_password_expires_at = null;
    await applicant.save();

    return CommonUtil.success(res, "Password reset successfully.");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
