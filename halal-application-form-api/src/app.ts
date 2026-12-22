// The Express application, without any startup side effects — server.ts
// connects to MongoDB and listens; tests import this directly.
import express, { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import passport from "passport";
import v1Routes from "./routes/v1/index.route";
import { applyRoutes } from "./utils/route-applier";
import "./utils/auth-handler";
import {
  securityHeaders,
  corsPolicy,
  sanitizeInput,
  authIpLimiter,
  authAccountLimiter,
  applicantLoginLimiter,
  paymentCallbackLimiter,
  paymentCallbackTxLimiter,
} from "./middleware/security";

const app = express();

// Number of reverse proxies in front of this process (the external app's /v1
// proxy, a load balancer). Rate limiting keys on req.ip, which is only the
// real client address when this is right. Leave unset when clients connect
// directly — trusting X-Forwarded-For there would let them spoof their IP.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(hops) ? hops : process.env.TRUST_PROXY);
}

// Liveness + database check for the deploy health check (Issue Portal) and any
// load balancer: 503 until MongoDB answers, so a container that cannot reach
// its database is reported as a failed deploy instead of put into service.
app.get("/health", async (_req: Request, res: Response) => {
  try {
    if (mongoose.connection.readyState !== 1) throw new Error("not connected");
    await mongoose.connection.db.admin().ping();
    res.json({ status: 1, message: "ok" });
  } catch {
    res.status(503).json({ status: 0, message: "database unavailable" });
  }
});

app.use(securityHeaders);
app.use(corsPolicy);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeInput);
app.use(passport.initialize());

// Brute-force protection for every unauthenticated credential endpoint.
app.use(
  ["/v1/auth", "/v1/forgot-password", "/v1/reset-forgot-password", "/v1/refresh-token"],
  authIpLimiter,
);
app.use("/v1/auth/login", applicantLoginLimiter);
app.use(
  ["/v1/auth/admin-login", "/v1/auth/verify-otp", "/v1/auth/resend-otp", "/v1/forgot-password"],
  authAccountLimiter,
);
const callbackPaths = ["/v1/payments/acleda/callback", "/v1/payments/aba/callback"];
app.use(callbackPaths, paymentCallbackLimiter);
app.use(callbackPaths, paymentCallbackTxLimiter);

applyRoutes("/v1", v1Routes, app);

app.get("/", (_req: Request, res: Response) => {
  res.json({ status: 1, message: "halal-application-form-api", deployTest: "5" });
});

// 404 + error handlers (template: middleware/error-handlers.ts)
app.use((req: Request, res: Response) => {
  res.status(404).json({ status: 0, message: "Route not found" });
});
app.use(
  (err: { type?: string; status?: number }, req: Request, res: Response, _next: NextFunction) => {
    // Malformed JSON / oversized body from express.json() — the client's fault.
    if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
      return res.status(err.status || 400).json({ status: 0, message: "Invalid request body" });
    }
    console.error(err);
    res.status(500).json({ status: -1, message: "Internal Server Error" });
  },
);

export default app;
