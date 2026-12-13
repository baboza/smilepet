import { Suspense } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { LostFoundPost } from "@/lib/lostFoundUtils";
import { FindFeedClient } from "@/components/lost-found/FindFeedClient";

export const revalidate = 300;

async function fetchInitialPosts(): Promise<LostFoundPost[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "lost_found_posts"), orderBy("createdAt", "desc"), limit(120))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as any),
      province: (d.data() as any).province || "มหาสารคาม",
    })) as LostFoundPost[];
  } catch (err) {
    console.error("SSR fetchInitialPosts fallback:", err);
    return [];
  }
}

export default async function FindPage() {
  const initialPosts = await fetchInitialPosts();

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAFA]" />}>
      <FindFeedClient initialPosts={initialPosts} />
    </Suspense>
  );
}
