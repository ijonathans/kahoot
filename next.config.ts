import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // allow phones on the LAN to load dev assets (dev-only setting, ignored in production)
  allowedDevOrigins: ["192.168.0.199", "192.168.56.1"],
};

export default nextConfig;
