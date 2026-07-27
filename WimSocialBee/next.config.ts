import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverBodySizeLimit: "55mb", // allow PDF uploads up to 50 MB
  },
};

export default nextConfig;
