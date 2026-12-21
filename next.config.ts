import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    // bytebuffer (used by the APK parser) has an optional native "memcpy" dependency.
    config.resolve.alias = { ...config.resolve.alias, memcpy: false };
    if (!isServer) {
      // The IPA parser's plist libraries import Node's fs, but only use it for
      // reading from disk, which never happens in the browser.
      config.resolve.fallback = { ...config.resolve.fallback, fs: false };
    }
    return config;
  },
};

export default nextConfig;
