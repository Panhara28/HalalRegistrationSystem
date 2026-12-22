// Sent on every response. frame-ancestors / X-Frame-Options stop other sites
// from embedding this console (clickjacking); 'self' is kept because the
// document and certificate previews are same-origin iframes.
// Content-Security-Policy is set per request in proxy.ts, where it can carry a nonce.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  outputFileTracingRoot: __dirname,
  poweredByHeader: false,
  // No "N" badge in development; errors still show.
  devIndicators: false,
  experimental: {
    // Uploads pass through proxy.ts on their way to the API, which accepts up to 10 MB per file.
    proxyClientMaxBodySize: "22mb",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

module.exports = nextConfig;
