// Environment validation — runs once at startup (server.ts) so a missing or
// placeholder secret stops the process instead of surfacing later as tokens
// signed with `undefined` or with a value that is public in .env.example.
const PLACEHOLDER = /change-me/i;
const MIN_SECRET_LENGTH = 32;

export const isProduction = process.env.NODE_ENV === "production";

// Password-reset tokens, and registration OTPs while SMS isn't set up, are echoed
// back in the HTTP response (forgot-password and register controllers). That is an
// account-takeover hole on any reachable server, so it is opt-in only.
export const authDebugCodesEnabled = process.env.AUTH_DEBUG_CODES === "true";

export function corsOrigins(): string[] {
  return (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function validateEnv() {
  const problems: string[] = [];

  for (const name of ["secret", "refresh_secret"]) {
    const value = process.env[name];
    if (!value) {
      problems.push(`${name} is not set`);
    } else if (isProduction && PLACEHOLDER.test(value)) {
      problems.push(`${name} still has the placeholder value from .env.example`);
    } else if (value.length < MIN_SECRET_LENGTH) {
      console.warn(
        `[config] ${name} is shorter than ${MIN_SECRET_LENGTH} characters — use a long random value.`,
      );
    }
  }
  if (process.env.secret && process.env.secret === process.env.refresh_secret) {
    problems.push("secret and refresh_secret must be different values");
  }
  if (isProduction && !process.env.MONGO_URI) {
    problems.push("MONGO_URI is not set");
  }

  if (problems.length > 0) {
    console.error("[config] Refusing to start:\n" + problems.map((p) => `  - ${p}`).join("\n"));
    process.exit(1);
  }

  if (isProduction && corsOrigins().length === 0) {
    console.warn(
      "[config] CORS_ORIGINS is not set — browsers on other origins (the admin app) will be blocked.",
    );
  }
  if (authDebugCodesEnabled) {
    console.warn(
      "[config] AUTH_DEBUG_CODES=true — OTPs and reset tokens are returned in API responses. Never enable this in production.",
    );
  }
}
