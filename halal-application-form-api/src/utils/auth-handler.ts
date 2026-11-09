import { Strategy as JwtStrategy, ExtractJwt, VerifiedCallback } from "passport-jwt";
import dotenv from "dotenv";
import passport from "passport";
import { getPrincipalById } from "../controllers/auth/user-lookup.controller";
import { ApplicantDocument } from "../models/applicant.model";
import { UserDocument } from "../models/user.model";

dotenv.config();

type JwtPayload = { id: string; kind: "applicant" | "user" };

// What the strategies below hand to passport: the applicant or internal-user
// document, tagged with which of the two it is.
export type Principal =
  (ApplicantDocument & { kind: "applicant" }) | (UserDocument & { kind: "user" });

const jwt_opts = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  // Presence is enforced at startup by validateEnv() (utils/config.ts).
  secretOrKey: process.env.secret as string,
};
passport.use(
  "jwt-access-token",
  new JwtStrategy(jwt_opts, async (jwt_payload: JwtPayload, done: VerifiedCallback) => {
    try {
      const user = await getPrincipalById(jwt_payload.id, jwt_payload.kind);
      if (user) {
        (user as Principal).kind = jwt_payload.kind;
        return done(null, user);
      }
      return done(null, false);
    } catch (err) {
      return done(err, false);
    }
  }),
);

const jwt_refresh_token_opts = {
  jwtFromRequest: ExtractJwt.fromBodyField("refresh_token"),
  secretOrKey: process.env.refresh_secret as string,
};
passport.use(
  "jwt-refresh-token",
  new JwtStrategy(
    jwt_refresh_token_opts,
    async (jwt_payload: JwtPayload, done: VerifiedCallback) => {
      try {
        const user = await getPrincipalById(jwt_payload.id, jwt_payload.kind);
        if (user) {
          (user as Principal).kind = jwt_payload.kind;
          return done(null, user);
        }
        return done(null, false);
      } catch (err) {
        return done(err, false);
      }
    },
  ),
);
