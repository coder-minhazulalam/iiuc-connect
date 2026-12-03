import type { NextConfig } from "next";

import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Verification evidence is uploaded through a Server Action. The file
      // limit is 5 MB (lib/verification/claim.ts); this leaves room for the
      // form fields and multipart overhead.
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    return [
      { source: "/Network", destination: "/directory" },
      { source: "/Network/:path*", destination: "/directory/:path*" },
      { source: "/Community", destination: "/sessions" },
      { source: "/Community/:path*", destination: "/sessions/:path*" },
      { source: "/CareerHub", destination: "/jobs" },
      { source: "/CareerHub/:path*", destination: "/jobs/:path*" },
      { source: "/campusLife", destination: "/verify" },
      { source: "/campusLife/:path*", destination: "/verify/:path*" },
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
