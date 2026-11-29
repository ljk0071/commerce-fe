import type { NextConfig } from "next";

const apiBaseUrl = new URL(process.env.API_BASE_URL ?? "http://localhost:8080");
const tunnelHostname = process.env.TUNNEL_HOSTNAME;

// Unsplash images skip the Next optimizer: ProductImage asks the Unsplash CDN for each width instead.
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
  // next dev prints each backend call the server makes (pages, server actions, /bff routes) with its full URL,
  // status and time, so a backend run beside it can be followed from the terminal. Development only.
  logging: {
    fetches: { fullUrl: true },
  },
  allowedDevOrigins: tunnelHostname ? [tunnelHostname] : [],
  experimental: {
    serverActions: { allowedOrigins: tunnelHostname ? [tunnelHostname] : [] },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    return [
      // Spring Security oauth2Login's browser paths. The proxy keeps the browser on this origin, sends X-Forwarded-Host
      // and passes X-Forwarded-Proto through, so the backend builds redirect_uri here. See contract/BACKEND_GUIDE.md.
      { source: "/oauth2/:path*", destination: `${apiBaseUrl.origin}/oauth2/:path*` },
      { source: "/login/oauth2/:path*", destination: `${apiBaseUrl.origin}/login/oauth2/:path*` },
    ];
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
