import type { NextConfig } from "next";
import { buildContentSecurityPolicy, getPortalMode } from "./src/backend/lib/portal-mode";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "*.supabase.in" },
      { protocol: "https", hostname: "*.cloudfront.net" },
      { protocol: "https", hostname: "*.s3.ap-southeast-2.amazonaws.com" },
      { protocol: "https", hostname: "*.s3.ap-south-1.amazonaws.com" },
    ],
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "");
    const rawPaths = process.env.BACKEND_PROXY_PATHS?.trim();
    if (!backendUrl || !rawPaths) return [];

    const prefixes = rawPaths
      .split(",")
      .map((p) => p.trim().replace(/\/+$/, ""))
      .filter((p) => p.startsWith("/api/"));

    const beforeFiles = prefixes.flatMap((prefix) => [
      { source: prefix, destination: `${backendUrl}${prefix}` },
      { source: `${prefix}/:path*`, destination: `${backendUrl}${prefix}/:path*` },
    ]);

    return { beforeFiles, afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: buildContentSecurityPolicy(getPortalMode()),
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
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

export default nextConfig;
