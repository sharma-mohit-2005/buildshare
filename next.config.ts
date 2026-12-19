import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config) => {
    // bytebuffer (used by the APK parser) has an optional native "memcpy" dependency.
    config.resolve.alias = { ...config.resolve.alias, memcpy: false };
    return config;
  },
};

export default nextConfig;
