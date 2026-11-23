import type { NextConfig } from "next";

const apiBaseUrl = new URL(process.env.API_BASE_URL ?? "http://localhost:8080");
const imageOrigins = (process.env.IMAGE_ORIGINS ?? apiBaseUrl.origin)
  .split(",")
  .map((origin) => new URL(origin.trim()));

const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: imageOrigins.map((url) => ({
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      port: url.port,
    })),
  },
};

export default nextConfig;
