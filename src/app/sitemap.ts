import type { MetadataRoute } from "next";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://smilepet.site";
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  try {
    const snap = await getDocs(collection(db, "cms_posts"));
    const postEntries: MetadataRoute.Sitemap = snap.docs
      .map((d) => d.data() as any)
      .filter((p) => p.status === "published" && p.slug)
      .map((p) => ({
        url: `${baseUrl}/blog/${encodeURIComponent(p.slug)}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : p.createdAt ? new Date(p.createdAt) : new Date(),
        changeFrequency: "monthly" as const,
        priority: 0.8,
      }));
    return [...staticEntries, ...postEntries];
  } catch {
    return staticEntries;
  }
}
