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
    // Web PLAN 16.5: /reports is reclaimed as the Reports history screen, so
    // the 16.4 redirect to /analytics is removed. Analytics keeps its own
    // canonical route; old /reports links now land on the history screen,
    // which is the route the design brief assigns to this history.
    return [];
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
    // 75 is the default for display; 90 is the source for cropping a stored
    // photo again (src/lib/image-crop.ts).
    qualities: [75, 90],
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
