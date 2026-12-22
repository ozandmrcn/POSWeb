/*
 * Next.js config: keeps the existing cache/prefetch and Tailwind Turbopack
 * settings, and registers the next-intl plugin so `src/i18n/request.ts` is
 * available to Server Components during both dev and production builds.
 */
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // Web PLAN 16.4: /reports is the legacy URL for the analytics workspace.
    // Temporary (307) so PLAN 16.5 can reclaim /reports for the Reports
    // history screen; a cached 308 would make that impossible. Next passes
    // the locale segment and any query string through to the destination.
    return [
      {
        source: "/:locale/reports",
        destination: "/:locale/analytics",
        permanent: false,
      },
    ];
  },
  // Next 16 blocks HMR/font requests when the dev server is opened from a
  // phone over the LAN. Override this comma-separated list when the machine's
  // local interface addresses change; production does not use these origins.
  allowedDevOrigins: (
    process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "192.168.1.102,169.254.83.107"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
