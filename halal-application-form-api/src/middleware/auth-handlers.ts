import { Request, Response, NextFunction } from "express";
import passport from "passport";
import { Principal } from "../utils/auth-handler";

// Template: business-registration-old-api's middleware/auth-handlers.ts,
// trimmed of CamDigiKey/permission-catalog checks — plain JWT + role string.
export default class AuthHandlers {
  public authenticateJWT(req: Request, res: Response, next: NextFunction) {
    passport.authenticate(
      "jwt-access-token",
      { session: false },
      (err: unknown, user: Principal | false) => {
        if (err) {
          console.error(err);
          return res.status(401).json({ status: -1, message: "Authentication failed." });
        }
        if (!user) {
          return res.status(401).json({ status: 0, message: "Unauthorized" });
        }
        if (user.kind === "user" && user.is_active === false) {
          return res.status(403).json({ status: 0, message: "User is not active" });
        }

        if (user.kind === "applicant") {
          req.applicant = user;
        } else {
          req.loginUser = user;
        }
        return next();
      },
    )(req, res, next);
  }

  public authenticateJWTRefreshToken(req: Request, res: Response, next: NextFunction) {
    passport.authenticate(
      "jwt-refresh-token",
      { session: false },
      (err: unknown, user: Principal | false) => {
        if (err) {
          console.error(err);
          return res.status(401).json({ status: -1, message: "Authentication failed." });
        }
        if (!user) {
          return res.status(401).json({ status: 0, message: "Unauthorized" });
        }
        if (user.kind === "applicant") {
          req.applicant = user;
        } else {
          req.loginUser = user;
        }
        return next();
      },
    )(req, res, next);
  }

  public authorize(role_options: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
      const loginUser = req.loginUser;
      if (!loginUser || !loginUser.role) {
        return res.status(401).json({ status: 0, message: "Unauthorized permission." });
      }
      if (role_options.includes(loginUser.role)) {
        return next();
      }
      return res.status(403).json({ status: 0, message: "Unauthorized permission." });
    };
  }

  // Some routes (applications, requests) are applicant-only — their
  // handlers dereference req.applicant!._id unconditionally. authenticateJWT
  // above accepts EITHER an applicant or internal-user token ("either JWT
  // works"), so without this an internal user's token sails through
  // authentication and then crashes the handler on undefined.applicant,
  // leaking a raw property-access error instead of a clean 403. Mount this
  // after authenticateJWT on any route whose handler assumes req.applicant.
  public requireApplicant(req: Request, res: Response, next: NextFunction) {
    if (!req.applicant) {
      return res
        .status(403)
        .json({ status: 0, message: "This action requires an applicant account." });
    }
    return next();
  }
}
