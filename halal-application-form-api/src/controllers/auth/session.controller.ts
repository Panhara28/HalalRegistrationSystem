import { Request, Response } from "express";
import bcrypt from "bcrypt";
import ApplicantModel from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { signAccessToken, signRefreshToken } from "./token.util";

// Applicant login/refresh-token — template: business-registration-old-api's
// controllers/external/sessions/session.controller.ts pattern.
export const login = async (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    // The username they registered with; an older account (no username) uses
    // its email. Spaces around it and capital letters (a phone keyboard often
    // capitalises the first one) don't matter.
    const identifier = String(req.body.username ?? req.body.email ?? "").trim();
    const applicant = await ApplicantModel.findOne({
      $or: [{ username: identifier }, { email: identifier }],
    })
      .collation({ locale: "en", strength: 2 })
      .select("+password");
    if (!applicant || !applicant.password) {
      return CommonUtil.fail(res, 0, "Invalid email or password", null, 401);
    }
    const matched = await bcrypt.compare(password, applicant.password);
    if (!matched) {
      return CommonUtil.fail(res, 0, "Invalid email or password", null, 401);
    }
    if (applicant.is_verified === false) {
      return CommonUtil.fail(
        res,
        -1,
        "This account is not verified yet. Please register again to get a new code.",
        null,
        403,
      );
    }

    const token = signAccessToken(String(applicant._id), "applicant");
    const refresh_token = signRefreshToken(String(applicant._id), "applicant");
    const { password: _password, ...userJson } = applicant.toObject();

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

// POST /v1/refresh-token — must match refreshAccessToken() in the external
// app's src/lib/api.ts exactly: Authorization: Bearer <refresh_token>
// header + body {refresh_token, is_refresh_token: true}, second
// passport-jwt "refresh" strategy validates req.applicant / req.loginUser.
export const refreshToken = async (req: Request, res: Response) => {
  try {
    const principal = req.applicant || req.loginUser;
    const kind: "applicant" | "user" = req.applicant ? "applicant" : "user";
    if (!principal) {
      return CommonUtil.fail(res, 0, "Unauthorized", null, 401);
    }

    const token = signAccessToken(String(principal._id), kind);
    const refresh_token = signRefreshToken(String(principal._id), kind);
    const { password: _password, ...userJson } = principal.toObject();

    return res.json({
      status: 1,
      message: "Token refreshed",
      token,
      refresh_token,
      user: userJson,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
