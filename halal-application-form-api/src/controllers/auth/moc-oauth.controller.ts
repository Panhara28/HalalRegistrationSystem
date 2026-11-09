import { Request, Response } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { getMocOAuthClient } from "../../utils/moc-oauth-client";
import { storeCodeVerifier, consumeCodeVerifier } from "../../utils/moc-oauth-pkce-store";
import { signAccessToken, signRefreshToken } from "./token.util";

const MOC_EMAIL_DOMAIN = "@moc.gov.kh";

// AAS login, step 1 — the admin app navigates the browser here directly
// (not a fetch call), and we 302 it on to the MOC identity provider.
export const initiate = async (req: Request, res: Response) => {
  try {
    const nonce = crypto.randomBytes(16).toString("hex");
    const state = jwt.sign(
      { nonce },
      process.env.secret as string,
      { expiresIn: "5m" } as jwt.SignOptions,
    );

    const codeVerifier = crypto.randomBytes(32).toString("base64url");
    const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
    await storeCodeVerifier(nonce, codeVerifier);

    const result = await getMocOAuthClient().getLoginToken({
      state,
      codeChallenge,
      codeChallengeMethod: "S256",
    });
    if (!result.success) {
      return CommonUtil.fail(res, 0, result.error?.message || "Unable to reach AAS login");
    }

    return res.redirect(result.data.redirectUri);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// AAS login, step 2 — the admin app's /auth/callback page lands here with
// the { code, state } the provider gave it, POSTed as JSON.
export const callback = async (req: Request, res: Response) => {
  try {
    const { code, state } = req.body;

    let nonce: string;
    try {
      const decoded = jwt.verify(state, process.env.secret as string) as { nonce: string };
      nonce = decoded.nonce;
    } catch {
      return CommonUtil.fail(
        res,
        0,
        "Invalid or expired login session. Please try again.",
        null,
        401,
      );
    }

    const codeVerifier = await consumeCodeVerifier(nonce);
    if (!codeVerifier) {
      return CommonUtil.fail(
        res,
        0,
        "Invalid or expired login session. Please try again.",
        null,
        401,
      );
    }

    const result = await getMocOAuthClient().validateAuthorizationCode({ code, codeVerifier });
    if (!result.success || !result.data.isValid || !result.data.payload) {
      return CommonUtil.fail(res, 0, "AAS authentication failed. Please try again.", null, 401);
    }

    const email = result.data.payload.email?.toLowerCase();
    if (!email || !email.endsWith(MOC_EMAIL_DOMAIN)) {
      return CommonUtil.fail(
        res,
        0,
        `Only ${MOC_EMAIL_DOMAIN} accounts can sign in with AAS.`,
        null,
        403,
      );
    }

    const user = await UserModel.findOne({ email }).select("+password").populate("department");
    if (!user) {
      return CommonUtil.fail(
        res,
        0,
        "No local officer account found for this email. Ask an admin to create your account first.",
        null,
        403,
      );
    }
    if (user.is_active === false) {
      return CommonUtil.fail(res, 0, "User is not active", null, 403);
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
