import type { MetadataRoute } from "next";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import { DEFAULT_CMS_POSTS } from "@/lib/cms";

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
    {
      url: `${baseUrl}/find`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/find/post`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/find/poster`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.92,
    },
    {
      url: `${baseUrl}/find/poster/cat`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.92,
    },
    {
      url: `${baseUrl}/find/province`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/find/guide/lost-cat`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/find/guide/lost-dog`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/find/guide/found-pet`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/find/heroes`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  // Programmatic SEO pages for all 77 Thai provinces
  const provinceEntries: MetadataRoute.Sitemap = THAI_PROVINCES.map((pv) => ({
    url: `${baseUrl}/find/province/${encodeURIComponent(pv)}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: 0.85,
  }));

  try {
    const [postSnap, lostFoundSnap] = await Promise.all([
      getDocs(collection(db, "cms_posts")),
      getDocs(query(collection(db, "lost_found_posts"), orderBy("createdAt", "desc"), limit(200))),
    ]);

    const remotePosts = postSnap.docs
      .map((d) => d.data() as any)
      .filter((p) => p.status === "published" && p.slug);
    const remoteSlugs = new Set(remotePosts.map((p) => p.slug));
    const allBlogPosts = [
      ...remotePosts,
      ...DEFAULT_CMS_POSTS.filter((p) => p.status === "published" && !remoteSlugs.has(p.slug)),
    ];

    const postEntries: MetadataRoute.Sitemap = allBlogPosts.map((p) => ({
      url: `${baseUrl}/blog/${encodeURIComponent(p.slug)}`,
      lastModified: p.updatedAt
        ? new Date(p.updatedAt)
        : p.createdAt
          ? new Date(p.createdAt)
          : new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    }));

    const lostFoundEntries: MetadataRoute.Sitemap = lostFoundSnap.docs.map((d) => {
      const data = d.data() as any;
      return {
        url: `${baseUrl}/find/${d.id}`,
        lastModified: data.updatedAt
          ? new Date(data.updatedAt)
          : data.createdAt
            ? new Date(data.createdAt)
            : new Date(),
        changeFrequency: "daily" as const,
        priority: 0.8,
      };
    });

    return [...staticEntries, ...provinceEntries, ...lostFoundEntries, ...postEntries];
  } catch {
    return [...staticEntries, ...provinceEntries];
  }
}
