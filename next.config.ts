import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "postgres"],
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    ];
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
    return [
      { source: "/:path*", headers: security },
      ...["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*", "/api/:path*", "/verify", "/login", "/forgot-password"].map(
        (source) => ({ source, headers: noindex }),
      ),
    ];
  },
};
export default config;
