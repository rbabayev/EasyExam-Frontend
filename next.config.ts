import type { NextConfig } from "next";

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:5148/api/:path*",
      },
    ];
  },
};

export default nextConfig;