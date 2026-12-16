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
      {
        source: "/poster",
        destination: "/find/poster",
        permanent: true,
      },
      {
        source: "/poster/:path*",
        destination: "/find/poster/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
