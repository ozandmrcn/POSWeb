import type { MetadataRoute } from "next";
import { THEME_BAR_COLORS } from "@/lib/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "POSWeb",
    short_name: "POSWeb",
    description: "Multi-tenant POS system for cafes",
    id: "/",
    start_url: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui", "browser"],
    // Orientation is never locked: tablets and phones run both ways (AGENTS.md).
    orientation: "any",
    background_color: "#1f1a17",
    // The dark theme is the default; the page updates it for light.
    theme_color: THEME_BAR_COLORS.dark,
    scope: "/",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Tables",
        short_name: "Tables",
        url: "/tables",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Orders",
        short_name: "Orders",
        url: "/orders",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Reports",
        short_name: "Reports",
        url: "/reports",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
    ],
    categories: ["business", "productivity"],
    lang: "en",
    dir: "ltr",
  };
}
