import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import createNextIntlPlugin from "next-intl/plugin";
import path from "node:path";
import { fileURLToPath } from "node:url";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
// Turbopack resolveAlias requires project-relative paths, not absolute filesystem paths.
const hugeiconsCompatPath = "./src/lib/icons/lucide-react-compat.tsx";
const hugeiconsCompatAbsolute = path.join(
  projectRoot,
  "src/lib/icons/lucide-react-compat.tsx",
);

// ---------------------------------------------------------------------------
// Content Security Policy
// ---------------------------------------------------------------------------
//
// WHAT IS ALLOWED AND WHY
//
// script-src:
//   'self'          — app's own JS bundles
//   'unsafe-inline' — Next.js 16 inlines a small bootstrap script in <head>
//                     that cannot be removed without nonce-based CSP (bigger
//                     refactor involving middleware). Required in production.
//   'unsafe-eval'   — Next.js dev server uses eval() for hot-module reload.
//                     REMOVED in production. Never present in prod builds.
//
// style-src:
//   'self' 'unsafe-inline' — Tailwind + shadcn/ui inject styles at runtime.
//
// img-src:
//   data:            — inline SVG data-URIs used by shadcn/ui icons
//   blob:            — object URLs created by browser for uploaded files
//   lh3.googleusercontent.com  — Google OAuth profile pictures
//   avatars.githubusercontent.com — GitHub OAuth profile pictures
//   cdn.sacdia.com   — catalog assets on R2 behind the Cloudflare cache
//   pub-*.r2.dev     — same bucket without cache (URLs stored before the CDN)
//                      and the profile photos bucket
//   *.r2.cloudflarestorage.com — Cloudflare R2 private endpoint
//
// font-src:
//   'self' data:     — next/font/google downloads Geist + Geist Mono at
//                      BUILD TIME and self-hosts them. No runtime Google Fonts
//                      requests are made, so no external font origin is needed.
//
// connect-src:
//   'self'           — Next.js API routes + HMR websocket in dev
//   NEXT_PUBLIC_API_URL — NestJS backend API. Sourced from the env var at
//                         build time so the value is baked into the header.
//                         Falls back to localhost:3000 to match client.ts.
//   maps.googleapis.com / maps.gstatic.com — Google Maps JS API + Places
//                                            (club location picker)
//
// script-src (maps):
//   maps.googleapis.com / maps.gstatic.com — Maps bootstrap + marker libs
//
// script-src / connect-src (PostHog):
//   https://*.posthog.com — US cloud ingestion plus lazy SDK bundles.
//   Session replay stays off in instrumentation-client.ts.
//
// img-src (maps):
//   maps tile/sprites from googleapis + gstatic
// frame-ancestors 'none' — redundant with X-Frame-Options: DENY but belt+
//                           suspenders (CSP takes precedence in modern browsers).
//
// REPORT-ONLY mode (for future use):
//   Swap the header name to "Content-Security-Policy-Report-Only" and add
//   `report-uri /api/csp-report` to collect violations without enforcement.
//   This is useful when evaluating nonce-based CSP before switching.
// ---------------------------------------------------------------------------

const isDev = process.env.NODE_ENV === "development";

const backendOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return "http://localhost:3000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3000";
  }
})();

const googleMapsScriptSrc =
  "https://maps.googleapis.com https://maps.gstatic.com";
const googleMapsConnectSrc =
  "https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com";
const googleMapsImgSrc =
  "https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://*.ggpht.com";

const posthogOrigins = "https://*.posthog.com";

const scriptSrc = isDev
  ? `'self' 'unsafe-inline' 'unsafe-eval' ${googleMapsScriptSrc} ${posthogOrigins}`
  : `'self' 'unsafe-inline' ${googleMapsScriptSrc} ${posthogOrigins}`;

const cspValue = [
  `default-src 'self'`,
  `script-src ${scriptSrc}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob: ${googleMapsImgSrc} https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://cdn.sacdia.com https://pub-c8aa231ae66c46ff96fc5e811994d9d2.r2.dev https://pub-c0e79f5fa4634581867fab5b0fed605c.r2.dev https://5da196c051c48c7a4ebeea275a2b23d1.r2.cloudflarestorage.com`,
  `font-src 'self' data: https://fonts.gstatic.com`,
  `connect-src 'self' ${backendOrigin} ${googleMapsConnectSrc} ${posthogOrigins} https://*.r2.cloudflarestorage.com https://cdn.sacdia.com https://pub-c8aa231ae66c46ff96fc5e811994d9d2.r2.dev https://pub-c0e79f5fa4634581867fab5b0fed605c.r2.dev https://*.sentry.io https://*.ingest.sentry.io https://*.ingest.us.sentry.io`,
  `worker-src 'self' blob:`,
  `object-src 'self' blob:`,
  `frame-src 'self' blob:`,
  `frame-ancestors 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
]
  .join("; ")
  .concat(";");

const nextConfig: NextConfig = {
  // Parent `sacdia/package-lock.json` (stub) + this app's pnpm-workspace.yaml
  // make Next infer the monorepo root as Turbopack's watch/trace root, which
  // scans backend/app/.worktrees/node_modules and burns CPU/disk. Pin both to
  // this package so HMR only watches sacdia-admin.
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
    resolveAlias: {
      "lucide-react": hugeiconsCompatPath,
    },
  },
  webpack: (config) => {
    config.resolve ??= {};
    config.resolve.alias ??= {};
    config.resolve.alias["lucide-react"] = hugeiconsCompatAbsolute;
    return config;
  },
  // No Server Action receives files: resource uploads go from the browser
  // straight to the backend (multipart POST /resources). 2mb covers the
  // largest real payloads (long text resources, clubs bulk import rows).
  experimental: {
    // Next 16 persists Turbopack's dev cache to disk by default. The `dev`
    // script wipes .next/dev on every start, so that cache is never reused,
    // yet it grew to ~12 GB within a single session. In-memory caching (HMR)
    // is unaffected.
    turbopackFileSystemCacheForDev: false,
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Content-Security-Policy", value: cspValue },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      // Google OAuth profile pictures
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      // GitHub OAuth profile pictures
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      // Catalog assets (honors, classes, badges) behind the Cloudflare cache
      {
        protocol: "https",
        hostname: "cdn.sacdia.com",
        pathname: "/**",
      },
      // Same bucket without cache: URLs stored before the CDN domain existed
      {
        protocol: "https",
        hostname: "pub-c8aa231ae66c46ff96fc5e811994d9d2.r2.dev",
        pathname: "/**",
      },
      // Cloudflare R2 — public CDN bucket (member photos, club assets)
      {
        protocol: "https",
        hostname: "pub-c0e79f5fa4634581867fab5b0fed605c.r2.dev",
        pathname: "/**",
      },
      // Cloudflare R2 — private S3-compatible endpoint (user profiles, secure documents)
      {
        protocol: "https",
        hostname: "5da196c051c48c7a4ebeea275a2b23d1.r2.cloudflarestorage.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
    // Catalog assets (honors, class logos, badges) are effectively immutable:
    // a replaced image gets a new object key. R2 sends no Cache-Control, so
    // this TTL is what the optimizer cache and the browser actually use.
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
    // Thumbnails render at 24-128 px. With explicit width/height next/image
    // emits 1x/2x variants picked from `imageSizes`, so every rendered size
    // and its 2x must exist here (28 -> 32/64, 40 -> 48/96, 48 -> 48/96,
    // 64 -> 64/128, 96 -> 96/256, 128 -> 128/256) to avoid oversized variants.
    imageSizes: [16, 24, 32, 48, 64, 96, 128, 256],
    // Only used for fluid (`fill` / `sizes`) images. Dropped 2048/3840: no
    // asset in the admin needs them and each width is a separate billed variant.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "sacdia-6g",

  project: "sacdia-admin",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  // tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
