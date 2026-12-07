import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/blog"],
      disallow: [
        "/dashboard",
        "/patients",
        "/opd",
        "/appointments",
        "/grooming",
        "/hotel",
        "/admit",
        "/pos",
        "/sales",
        "/reports",
        "/marketing",
        "/cms",
        "/admin",
        "/login",
        "/api/",
      ],
    },
    sitemap: "https://smilepet.site/sitemap.xml",
  };
}
