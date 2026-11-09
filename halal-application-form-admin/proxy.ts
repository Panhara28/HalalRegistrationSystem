import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const isDev = process.env.NODE_ENV !== "production";

export function proxy(request: NextRequest) {
  // The console calls the API as same-origin /v1/* (lib/api.ts); forward those to HALAL_API_ORIGIN.
  // Read per request so the deployed container's env file sets it without a rebuild —
  // a NEXT_PUBLIC_ variable would be frozen into the bundle at build time instead.
  if (request.nextUrl.pathname.startsWith("/v1/")) {
    const apiOrigin = process.env.HALAL_API_ORIGIN || "http://localhost:4000";
    return NextResponse.rewrite(
      new URL(request.nextUrl.pathname + request.nextUrl.search, apiOrigin),
    );
  }

  // Redirect "/" to the dashboard without rendering a page body on the redirect response.
  if (request.nextUrl.pathname === "/") {
    const response = NextResponse.redirect(new URL("/dashboard", request.url), 307);
    response.headers.set("Content-Type", "text/plain; charset=utf-8");
    return response;
  }

  // A fresh nonce per request lets Next.js mark its own scripts and styles, so they run without 'unsafe-inline'.
  // 'unsafe-eval' is only allowed in development (React debugging).
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // React renders style props as style attributes during SSR, which need 'unsafe-inline' for style-src-attr.
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
