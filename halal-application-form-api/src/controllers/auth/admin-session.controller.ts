import { Request, Response } from "express";
import bcrypt from "bcrypt";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { signAccessToken, signRefreshToken } from "./token.util";

// Internal user.model.ts login (no OTP) — separate from the applicant
// session controller since it's a different collection.
export const login = async (req: Request, res: Response) => {
  try {
    const { email, username, password } = req.body;
    // Accept either an email or a username as the login identifier.
    const identifier = String(email ?? username ?? "").trim();
    const user = await UserModel.findOne({
      $or: [{ email: identifier.toLowerCase() }, { email: identifier }, { username: identifier }],
    }).select("+password").populate("department");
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

    const token = signAccessToken(String(user._id), "user");
    const refresh_token = signRefreshToken(String(user._id), "user");
    const { password: _password, ...userJson } = user.toObject();

    return res.json({
      status: 1,
      message: "Login successfully",
      token,
      refresh_token,
      user: userJson,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
