import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export const revalidate = 60;

// In-memory fallback cache so even non-CDN traffic shares 1 Firestore read/min
let cachedPosts: any[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 15 * 1000;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bypass = searchParams.get("fresh") === "1";

  const now = Date.now();
  if (!bypass && cachedPosts && now - cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(
      { posts: cachedPosts, cached: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  }

  try {
    const snap = await getDocs(
      query(collection(db, "lost_found_posts"), orderBy("createdAt", "desc"), limit(120))
    );
    const posts = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as any),
      province: (d.data() as any).province || "มหาสารคาม",
    }));

    cachedPosts = posts;
    cachedAt = now;

    if (bypass) {
      revalidatePath("/find");
      revalidatePath("/");
    }

    return NextResponse.json(
      { posts, cached: false },
      {
        headers: {
          "Cache-Control": bypass
            ? "no-store"
            : "public, s-maxage=15, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("Error fetching lost_found_posts:", err);
    if (cachedPosts) {
      return NextResponse.json({ posts: cachedPosts, stale: true });
    }
    return NextResponse.json({ posts: [], error: "Failed to load posts" }, { status: 500 });
  }
}
