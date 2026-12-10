import type { NextConfig } from "next";
import {
  CLARITY_ORIGINS,
  META_PIXEL_ORIGINS,
  clarityId,
  metaPixelId,
} from "./lib/analytics";

/**
 * Security headers.
 *
 * On the Content-Security-Policy: Next's recommended nonce approach requires
 * dynamic rendering on every page that carries one. This shop is deliberately
 * static — 22 prerendered product pages and partial prerendering on the
 * catalogue — so adopting nonces would trade away the whole performance
 * architecture for it. The policy below therefore allows inline scripts, which
 * is the one real concession, and locks down everything else: no external
 * script origins, no framing, no plugins, forms only to our own origin.
 *
 * That concession is acceptable here because the app has exactly one
 * innerHTML-style sink (the JSON-LD block), and it is escaped with
 * toScriptJson. If a third-party script or user-supplied HTML is ever added,
 * revisit this and move to nonces.
 *
 * style-src needs 'unsafe-inline' because next/font injects inline styles.
 */
const isProduction = process.env.NODE_ENV === "production";

/**
 * Analytics origins are added only when that analytics tool is actually
 * configured. Widening the policy for a pixel nobody uses would weaken it for
 * no benefit; forgetting to widen it when one IS used would silently break the
 * pixel, so the two are derived from the same source.
 */
const pixel = metaPixelId();
const clarity = clarityId();

const scriptOrigins = [
  ...(pixel ? [META_PIXEL_ORIGINS.script] : []),
  ...(clarity ? [CLARITY_ORIGINS.script] : []),
];
const imageOrigins = pixel ? [META_PIXEL_ORIGINS.image] : [];
const connectOrigins = [
  ...(pixel ? [META_PIXEL_ORIGINS.image] : []),
  ...(clarity ? [CLARITY_ORIGINS.connect] : []),
];

function directive(base: string, extra: string[]): string {
  return [base, ...extra].join(" ");
}

const contentSecurityPolicy = [
  "default-src 'self'",
  // 'unsafe-eval' is required by React in development only.
  directive(
    `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
    scriptOrigins,
  ),
  "style-src 'self' 'unsafe-inline'",
  directive("img-src 'self' data: blob:", imageOrigins),
  "font-src 'self'",
  directive("connect-src 'self'", connectOrigins),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  // Only meaningful over HTTPS, and dangerous to send from a local dev server.
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
