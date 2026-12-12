import type { MetadataRoute } from "next";

const DISALLOW_PRIVATE = [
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
  "/lost-found-admin",
  "/admin",
  "/login",
  "/portal",
  "/api/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/blog", "/find", "/llms.txt"],
        disallow: DISALLOW_PRIVATE,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "Google-Extended",
          "PerplexityBot",
          "ClaudeBot",
        ],
        allow: ["/", "/blog", "/find", "/llms.txt"],
        disallow: DISALLOW_PRIVATE,
      },
    ],
    sitemap: "https://smilepet.site/sitemap.xml",
  };
}
