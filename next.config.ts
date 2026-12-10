import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Inlined into both server and client code, so "today" is the same everywhere.
  env: {
    APP_TIMEZONE: process.env.APP_TIMEZONE ?? "Asia/Dhaka",
  },
  async headers() {
    return [
      {
        // The service worker must never be cached, so fixes reach installed apps straight away.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
