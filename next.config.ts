import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/lost-found",
        destination: "/find",
        permanent: true,
      },
      {
        source: "/lost-found/:path*",
        destination: "/find/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
