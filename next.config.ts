import type { NextConfig } from "next";
import { LEGACY_STAFF_REDIRECTS } from "./lib/dashboard/redirects";

const nextConfig: NextConfig = {
  // The testing shortcuts (lib/config/demo.ts) are OFF unless a build sets this to "true".
  // Giving it a fixed value at build time lets the build remove the shortcut's code entirely
  // from a normal build, instead of shipping it switched off.
  env: {
    NEXT_PUBLIC_DEMO_TOOLS: process.env.NEXT_PUBLIC_DEMO_TOOLS === "true" ? "true" : "false",
  },
  // Old staff addresses under /grappstore now lead to GrappDashboard (ROADMAP.md §17).
  async redirects() {
    return LEGACY_STAFF_REDIRECTS;
  },
};

export default nextConfig;
