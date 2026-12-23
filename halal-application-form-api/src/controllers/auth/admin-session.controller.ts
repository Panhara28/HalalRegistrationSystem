import { Request, Response } from "express";
import bcrypt from "bcrypt";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { signAccessToken, signRefreshToken } from "./token.util";
import { issueOtp, otpProblem } from "./register.controller";
import { normalizePhone, releaseCooldown } from "../../utils/sms";

const findByIdentifier = (identifier: string) =>
  UserModel.findOne({
    $or: [{ email: identifier.toLowerCase() }, { email: identifier }, { username: identifier }],
  });

const identifierOf = (body: { email?: unknown; username?: unknown }) =>
  String(body.email ?? body.username ?? "").trim();

const sessionReply = (res: Response, user: InstanceType<typeof UserModel>) => {
  const token = signAccessToken(String(user._id), "user");
  const refresh_token = signRefreshToken(String(user._id), "user");
  const { password: _password, otp_code: _code, ...userJson } = user.toObject();
  return res.json({
    status: 1,
    message: "Login successfully",
    token,
    refresh_token,
    user: userJson,
  });
};

// Internal user.model.ts login — separate from the applicant session controller
// since it's a different collection. After the password, a code is texted to the
// account's phone_number and /auth/admin-login/verify-otp finishes the sign-in
// (the reply here has `otp_required` and no token). An account with no valid
// phone number cannot be texted, so it still signs in with the password alone.
export const login = async (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    const user = await findByIdentifier(identifierOf(req.body))
      .select("+password")
      .populate("department");
    if (!user || !user.password) {
      return CommonUtil.fail(res, 0, "Invalid email or password", null, 401);
    }
    if (user.is_active === false) {
      return CommonUtil.fail(res, 0, "User is not active", null, 403);
    }
    const matched = await bcrypt.compare(password, user.password);
    if (!matched) {
      return CommonUtil.fail(res, 0, "Invalid email or password", null, 401);
    }

    const phone = normalizePhone(user.phone_number);
    if (!phone) return sessionReply(res, user);

    const otp = await issueOtp(phone);
    if (!otp.fields) return CommonUtil.fail(res, -1, otp.problem);
    await UserModel.updateOne({ _id: user._id }, { $set: { ...otp.fields, otp_attempts: 0 } });
    return res.json({
      status: 1,
      message: "A code was sent to your phone.",
      otp_required: true,
      ...otp.reply,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const verifyLoginOtp = async (req: Request, res: Response) => {
  try {
    const { otp } = req.body;
    if (typeof otp !== "string" && typeof otp !== "number") {
      return CommonUtil.fail(res, -1, "Enter the verification code.");
    }
    const user = await findByIdentifier(identifierOf(req.body))
      .select("+otp_code +otp_expires_at +otp_attempts")
      .populate("department");
    if (!user || user.is_active === false) {
      return CommonUtil.fail(res, -1, "This code has expired. Please ask for a new one.");
    }
    const problem = await otpProblem(user, otp, () =>
      UserModel.updateOne({ _id: user._id }, { $inc: { otp_attempts: 1 } }),
    );
    if (problem) return CommonUtil.fail(res, -1, problem);

    user.otp_code = null;
    user.otp_expires_at = null;
    user.otp_attempts = 0;
    await user.save();
    const phone = normalizePhone(user.phone_number);
    if (phone) await releaseCooldown(phone);
    return sessionReply(res, user);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
