import type { NextConfig } from "next";

const apiBaseUrl = new URL(process.env.API_BASE_URL ?? "http://localhost:8080");
const imageOrigins = (process.env.IMAGE_ORIGINS ?? apiBaseUrl.origin)
  .split(",")
  .map((origin) => new URL(origin.trim()));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: imageOrigins.map((url) => ({
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      port: url.port,
    })),
  },
};

export default nextConfig;
