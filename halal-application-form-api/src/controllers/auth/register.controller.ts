import { Request, Response } from "express";
import bcrypt from "bcrypt";
import crypto from "crypto";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { signAccessToken, signRefreshToken } from "./token.util";
import { authDebugCodesEnabled } from "../../utils/config";

// Applicant register — writes to applicant.model.ts. Template pattern:
// business-registration-old-api's register controllers, trimmed of
// CamDigiKey since this app uses plain email/password.
//
// No mailer is wired up yet, so a registered account is left
// unverified with a 6-digit OTP stored in plaintext (see the note in
// applicant.model.ts) instead of being logged in immediately. The
// frontend redirects to an OTP screen; `otp_debug` stands in for the
// email that would normally deliver the code. It is only returned when
// AUTH_DEBUG_CODES=true (utils/config.ts) — with it on, the OTP proves
// nothing, so it must stay off anywhere real applicants can reach, and
// be removed entirely once real delivery exists.
function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

const OTP_TTL_MS = 10 * 60 * 1000;

export const register = async (req: Request, res: Response) => {
  try {
    const {
      email,
      password,
      first_name_kh,
      last_name_kh,
      first_name_en,
      last_name_en,
      personal_code,
      mobile_phone,
    } = req.body;
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";

    const existing = await ApplicantModel.findOne({ email });
    if (existing) {
      return CommonUtil.fail(res, 0, "Email is already registered");
    }
    // One account per username, capitals ignored; an email can't be taken as
    // somebody else's username either (login accepts both).
    if (username) {
      const taken = await ApplicantModel.findOne({ $or: [{ username }, { email: username }] })
        .collation({ locale: "en", strength: 2 })
        .select("_id");
      if (taken) return CommonUtil.fail(res, 0, "Username is already taken");
    }

    const hashed = await bcrypt.hash(password, 10);
    const otp_code = generateOtp();
    const applicant = await ApplicantModel.create({
      email,
      username: username || null,
      password: hashed,
      first_name_kh,
      last_name_kh,
      first_name_en,
      last_name_en,
      personal_code,
      mobile_phone,
      is_verified: false,
      otp_code,
      otp_expires_at: new Date(Date.now() + OTP_TTL_MS),
    });

    return res.json({
      status: 1,
      message: "Registered successfully. Enter the verification code to continue.",
      email: applicant.email,
      ...(authDebugCodesEnabled ? { otp_debug: otp_code } : {}),
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const verifyOtp = async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;
    if (
      typeof email !== "string" ||
      !email ||
      (typeof otp !== "string" && typeof otp !== "number")
    ) {
      return CommonUtil.fail(res, -1, "Email and verification code are required.");
    }

    const applicant = await ApplicantModel.findOne({ email }).select("+otp_code +otp_expires_at");
    if (!applicant) {
      return CommonUtil.fail(res, -1, "Account not found.");
    }
    if (applicant.is_verified) {
      return CommonUtil.fail(res, -1, "This account is already verified.");
    }
    if (
      !applicant.otp_code ||
      !applicant.otp_expires_at ||
      applicant.otp_expires_at.getTime() < Date.now()
    ) {
      return CommonUtil.fail(res, -1, "This code has expired. Please register again.");
    }
    if (String(otp).trim() !== applicant.otp_code) {
      return CommonUtil.fail(res, -1, "Incorrect verification code.");
    }

    applicant.is_verified = true;
    applicant.otp_code = null;
    applicant.otp_expires_at = null;
    await applicant.save();

    // Verification doubles as first sign-in — same token shape as
    // session.controller.ts's login() — so the frontend can skip
    // straight to the app instead of bouncing through the login page.
    const token = signAccessToken(String(applicant._id), "applicant");
    const refresh_token = signRefreshToken(String(applicant._id), "applicant");
    const { password: _password, ...userJson } = applicant.toObject();

    return res.json({
      status: 1,
      message: "Account verified.",
      token,
      refresh_token,
      user: userJson,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
