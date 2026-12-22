import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// /v1/* is proxied to HALAL_API_ORIGIN by src/proxy.ts instead of a
// rewrites() rule here — see that file for why (rewrites() only runs once,
// at build time, and can't pick up a runtime env var).
// Sent on every response. frame-ancestors / X-Frame-Options stop other sites
// from embedding the applicant portal (clickjacking).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Self-contained server (node server.js): the production image doesn't load
  // next.config.ts or the next-intl plugin at runtime, so it needs no SWC
  // native binary and runs on a read-only filesystem with a noexec /tmp.
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  // No "N" badge in development; errors still show.
  devIndicators: false,
  experimental: {
    // Uploads pass through proxy.ts on their way to the API, which accepts up to 20 MB per file.
    proxyClientMaxBodySize: "22mb",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
