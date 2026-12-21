import { Request, Response } from "express";
import bcrypt from "bcrypt";
import crypto from "crypto";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { signAccessToken, signRefreshToken } from "./token.util";
import { authDebugCodesEnabled } from "../../utils/config";
import { normalizePhone, sendSms, SmsRefused, smsReady } from "../../utils/sms";

// Applicant register — writes to applicant.model.ts. The account stays
// unverified, and can't sign in, until the 6-digit code texted to its phone is
// entered on the OTP screen.
//
// Without an SMS key (NOMSA_API_KEY), AUTH_DEBUG_CODES=true returns the code as
// `otp_debug` instead, for local development only. With a key it never does.
function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

const OTP_TTL_MS = 10 * 60 * 1000;

// Texts a new code. Returns what to store and what to tell the applicant, or why
// it couldn't be sent.
async function issueOtp(phone: string) {
  const otp_code = generateOtp();
  if (smsReady()) {
    try {
      await sendSms(
        phone,
        `${otp_code} is your Halal Registration code. It expires in 10 minutes. Do not share it.`,
      );
    } catch (error) {
      if (error instanceof SmsRefused) return { problem: error.message };
      console.error("[sms] verification code not sent:", (error as Error).message);
      return { problem: "The code could not be sent. Please try again in a minute." };
    }
  } else if (!authDebugCodesEnabled) {
    console.error("[sms] NOMSA_API_KEY is not set: nobody can register");
    return { problem: "Registration is not available right now. Please try again later." };
  }
  return {
    fields: { otp_code, otp_expires_at: new Date(Date.now() + OTP_TTL_MS) },
    reply: {
      phone_hint: phone.slice(-3),
      ...(smsReady() ? {} : { otp_debug: otp_code }),
    },
  };
}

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
    } = req.body;
    const mobile_phone = normalizePhone(req.body.mobile_phone)!; // registerValidateRules
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";

    const existing = await ApplicantModel.findOne({ email });
    // Never verified (a mistyped phone, a code that never came): register again.
    if (existing && existing.is_verified !== false) {
      return CommonUtil.fail(res, 0, "Email is already registered");
    }
    // One account per username, capitals ignored; an email can't be taken as
    // somebody else's username either (login accepts both).
    if (username) {
      const taken = await ApplicantModel.findOne({ $or: [{ username }, { email: username }] })
        .collation({ locale: "en", strength: 2 })
        .select("_id");
      if (taken && !taken._id.equals(existing?._id)) {
        return CommonUtil.fail(res, 0, "Username is already taken");
      }
    }

    const hashed = await bcrypt.hash(password, 10);
    const otp = await issueOtp(mobile_phone);
    if (!otp.fields) return CommonUtil.fail(res, -1, otp.problem);
    const account = {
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
      ...otp.fields,
    };
    if (existing) {
      await ApplicantModel.updateOne({ _id: existing._id, is_verified: false }, { $set: account });
    } else await ApplicantModel.create(account);

    return res.json({
      status: 1,
      message: "Registered successfully. Enter the verification code to continue.",
      email,
      ...otp.reply,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Sends a new code to the phone the account registered with.
export const resendOtp = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (typeof email !== "string" || !email) return CommonUtil.fail(res, -1, "Email is required.");
    const applicant = await ApplicantModel.findOne({ email });
    if (!applicant) return CommonUtil.fail(res, -1, "Account not found.");
    if (applicant.is_verified) {
      return CommonUtil.fail(res, -1, "This account is already verified.");
    }
    const phone = normalizePhone(applicant.mobile_phone);
    if (!phone) {
      return CommonUtil.fail(res, -1, "This phone number is not valid. Please register again.");
    }
    const otp = await issueOtp(phone);
    if (!otp.fields) return CommonUtil.fail(res, -1, otp.problem);
    await ApplicantModel.updateOne(
      { _id: applicant._id, is_verified: false },
      { $set: otp.fields },
    );
    return res.json({ status: 1, message: "A new code was sent.", ...otp.reply });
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
      return CommonUtil.fail(res, -1, "This code has expired. Please ask for a new one.");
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
