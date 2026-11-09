import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "../i18n.config";

// Simplified from the source project's proxy.ts: this project has no backend
// session/auth cookie yet, so this only handles locale-prefixed routing
// (e.g. "/" -> "/{locale}/auth/login", "/foo" -> "/{locale}/foo"). Once a
// backend is wired up, re-add auth-cookie gating similar to the source app.
const intlProxy = createIntlMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
});

// /v1/* is handled here (not next.config.ts's rewrites()) so HALAL_API_ORIGIN
// is read fresh on every request. rewrites() only runs once, at `next build`
// time, and freezes its resolved destination into .next/routes-manifest.json
// — a self-hosted `next start` replays that manifest and never re-invokes
// rewrites() again, so a runtime env var (as set by the UAT env file) had no
// effect and every deployment silently proxied to the build-time default.
// This function runs per request against the live process env instead.
export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/v1/")) {
    const apiOrigin = process.env.HALAL_API_ORIGIN || "http://localhost:4000";
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, apiOrigin);
    return NextResponse.rewrite(url);
  }
  return intlProxy(req);
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};
