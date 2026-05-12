import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Phase 2 polish: disable the Next.js dev tools indicator (default bottom-left
  // "N" badge in dev mode). This project is a local desktop tool; the indicator
  // is not localized and adds visual noise. See docs/ui.md Phase 2 patch notes.
  devIndicators: false,
};

export default nextConfig;
