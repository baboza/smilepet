import type { Metadata } from "next";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const snap = await getDoc(doc(db, "lost_found_posts", id));
    if (!snap.exists()) {
      return {
        title: "ประกาศสัตว์เลี้ยงหาย / พบสัตว์หลง",
      };
    }

    const p = snap.data() as any;
    const prefix = p.status === "reunited" ? "กลับบ้านแล้ว:" : p.type === "lost" ? "ตามหาสัตว์หาย:" : "พบสัตว์หลง:";
    const petLabel = p.petName || `พบ${p.species || "สัตว์เลี้ยง"}พลัดหลง`;
    const locLabel = [p.province ? `จ.${p.province}` : null, p.area, p.location].filter(Boolean).join(" ");
    const title = `${prefix} ${petLabel} (${p.species || "สัตว์เลี้ยง"}) — ${locLabel}`;
    const description = [
      p.breed ? `พันธุ์ ${p.breed}` : null,
      p.color ? `สี ${p.color}` : null,
      p.details || null,
      p.contactPhone ? `ติดต่อ ${p.contactPhone}` : null,
    ]
      .filter(Boolean)
      .join(" • ");

    const ogImage =
      p.imageUrl && p.imageUrl.startsWith("http") ? p.imageUrl : undefined;

    return {
      title,
      description,
      alternates: {
        canonical: `https://smilepet.site/find/${id}`,
      },
      openGraph: {
        type: "article",
        locale: "th_TH",
        url: `https://smilepet.site/find/${id}`,
        title,
        description,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
    };
  } catch {
    return {
      title: "ประกาศสัตว์เลี้ยงหาย / พบสัตว์หลง | SmilePet Find",
    };
  }
}

export default function LostFoundDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
