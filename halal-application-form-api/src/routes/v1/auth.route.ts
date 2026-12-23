import { Route } from "../../utils/route-applier";
import * as RegisterController from "../../controllers/auth/register.controller";
import * as SessionController from "../../controllers/auth/session.controller";
import * as AdminSessionController from "../../controllers/auth/admin-session.controller";
import * as MocOauthController from "../../controllers/auth/moc-oauth.controller";
import * as ForgotPasswordController from "../../controllers/auth/forgot-password.controller";
import {
  registerValidateRules,
  loginValidateRules,
  applicantLoginValidateRules,
  mocOauthCallbackValidateRules,
} from "../../middleware/validations/auth.validator.rule";

const routes: Route[] = [
  {
    path: "/auth/register",
    method: "post",
    validators: registerValidateRules,
    handler: RegisterController.register,
  },
  {
    path: "/auth/verify-otp",
    method: "post",
    handler: RegisterController.verifyOtp,
  },
  {
    path: "/auth/resend-otp",
    method: "post",
    handler: RegisterController.resendOtp,
  },
  // Applicant sign-in by phone: text a code, then exchange it for a session.
  {
    path: "/auth/login/request-otp",
    method: "post",
    handler: RegisterController.requestLoginOtp,
  },
  {
    path: "/auth/login/verify-otp",
    method: "post",
    handler: RegisterController.verifyLoginOtp,
  },
  {
    path: "/auth/login",
    method: "post",
    validators: applicantLoginValidateRules,
    handler: SessionController.login,
  },
  // Internal admin/reviewer login — separate collection (user.model.ts),
  // no OTP.
  {
    path: "/auth/admin-login",
    method: "post",
    validators: loginValidateRules,
    handler: AdminSessionController.login,
  },
  {
    path: "/auth/admin-login/verify-otp",
    method: "post",
    handler: AdminSessionController.verifyLoginOtp,
  },
  // AAS/MOC OAuth login for internal officers — resolves to the same
  // user.model.ts collection as /auth/admin-login, matched by email.
  {
    path: "/auth/moc-oauth/login",
    method: "get",
    handler: MocOauthController.initiate,
  },
  {
    path: "/auth/moc-oauth/callback",
    method: "post",
    validators: mocOauthCallbackValidateRules,
    handler: MocOauthController.callback,
  },
  // Must match refreshAccessToken() in the external app's src/lib/api.ts
  // exactly: Authorization: Bearer <refresh_token> header + body
  // {refresh_token, is_refresh_token: true}.
  {
    path: "/refresh-token",
    method: "post",
    authentication_refresh_token: true,
    handler: SessionController.refreshToken,
  },
  // Applicant self-service password recovery — matches the external
  // app's forgot-password-form.tsx / reset-password-token-form.tsx.
  {
    path: "/forgot-password",
    method: "post",
    handler: ForgotPasswordController.forgotPassword,
  },
  {
    path: "/reset-forgot-password",
    method: "post",
    handler: ForgotPasswordController.resetForgotPassword,
  },
];

export default routes;
