import { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { corsOrigins, isProduction } from "../utils/config";

export const securityHeaders = helmet();

// Only the admin app calls this API from a browser on another origin — the
// external app goes through its own /v1 proxy (same-origin), and requests
// without an Origin header (curl, server-to-server) are unaffected by CORS.
// Outside production, any localhost port is allowed so `npm run dev` works
// without configuration.
const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export const corsPolicy = cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, false);
    const allowed =
      corsOrigins().includes(origin) || (!isProduction && LOCALHOST_ORIGIN.test(origin));
    return callback(null, allowed);
  },
});

const tooManyRequests = (_req: Request, res: Response) => {
  res
    .status(429)
    .json({ status: 0, message: "Too many attempts. Please wait a few minutes and try again." });
};

const intFromEnv = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const AUTH_WINDOW_MS = 15 * 60 * 1000;

// Per client IP, across every auth endpoint. Needs TRUST_PROXY set correctly
// when the API sits behind the external app's proxy or a load balancer —
// otherwise every applicant shares the proxy's IP.
export const authIpLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  limit: intFromEnv("AUTH_RATE_LIMIT_PER_IP", 100),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: tooManyRequests,
});

// Per account (the email in the body), regardless of IP — this is what stops
// password and OTP guessing against one account from many addresses.
export const authAccountLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  limit: intFromEnv("AUTH_RATE_LIMIT_PER_ACCOUNT", 10),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const email = req.body?.email;
    if (typeof email === "string" && email.trim()) {
      return `account:${email.trim().toLowerCase()}`;
    }
    return ipKeyGenerator(req.ip ?? "");
  },
  handler: tooManyRequests,
});

// Drops MongoDB operator keys ("$ne", "$gt", "a.b") from client input so a
// JSON body like {"token": {"$ne": null}} can't turn an equality lookup into
// a query that matches someone else's record.
function stripOperators(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripOperators);
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (key.startsWith("$") || key.includes(".")) continue;
      clean[key] = stripOperators(source[key]);
    }
    return clean;
  }
  return value;
}

export const sanitizeInput = (req: Request, _res: Response, next: NextFunction) => {
  if (req.body) req.body = stripOperators(req.body);
  if (req.query) {
    const query: Record<string, unknown> = req.query;
    for (const key of Object.keys(query)) {
      if (key.startsWith("$") || key.includes(".")) {
        delete query[key];
      } else {
        query[key] = stripOperators(query[key]);
      }
    }
  }
  return next();
};
