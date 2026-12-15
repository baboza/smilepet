import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { AlertCircle, ArrowLeft, ArrowRight, Bird, Calendar, Cat, Dog, Heart, MapPin, PawPrint, Phone, Plus } from "lucide-react";

import { db } from "@/lib/firebase/config";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import { formatThaiDate, getPetFallbackLabel, type LostFoundPost } from "@/lib/lostFoundUtils";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ province: string }>;
}): Promise<Metadata> {
  const { province: raw } = await params;
  const province = decodeURIComponent(raw);
  if (!THAI_PROVINCES.includes(province)) {
    return { title: "ไม่พบจังหวัดที่ค้นหา | SmilePet Find" };
  }

  const title = `แจ้งหมาหาย แมวหาย ${province} | พบสัตว์หลง จ.${province} — SmilePet Find`;
  const description = `ศูนย์แจ้งหมาหาย แมวหาย จังหวัด${province} ลงประกาศตามหาสัตว์เลี้ยงหาย พบสัตว์พลัดหลงในพื้นที่ จ.${province} ฟรี ปักหมุดแผนที่ สร้างรูปโปสเตอร์แชร์ Facebook/LINE ได้ทันที`;
  const url = `https://smilepet.site/find/province/${encodeURIComponent(province)}`;

  return {
    title: { absolute: title },
    description,
    keywords: [
      `หมาหาย ${province}`,
      `แมวหาย ${province}`,
      `แจ้งหมาหาย ${province}`,
      `แจ้งแมวหาย ${province}`,
      `พบหมาหลง ${province}`,
      `พบแมวหลง ${province}`,
      `ประกาศสัตว์หาย ${province}`,
      "SmilePet Find",
    ],
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "th_TH",
      url,
      title,
      description,
      images: [
        {
          url: "https://smilepet.site/og-find.png",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["https://smilepet.site/og-find.png"],
    },
  };
}

async function fetchProvincePosts(province: string): Promise<LostFoundPost[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, "lost_found_posts"),
        where("province", "==", province),
        limit(40)
      )
    );
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as LostFoundPost);
    list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    return list;
  } catch (err) {
    console.error("Error fetching province lost-found posts:", err);
    return [];
  }
}

export default async function LostFoundProvincePage({
  params,
}: {
  params: Promise<{ province: string }>;
}) {
  const { province: raw } = await params;
  const province = decodeURIComponent(raw);

  if (!THAI_PROVINCES.includes(province)) {
    notFound();
  }

  const posts = await fetchProvincePosts(province);
  const activeLost = posts.filter((p) => p.type === "lost" && p.status !== "reunited");
  const activeFound = posts.filter((p) => p.type === "found" && p.status !== "reunited");
  const reunited = posts.filter((p) => p.status === "reunited");

  const provinceUrl = `https://smilepet.site/find/province/${encodeURIComponent(province)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "SmilePet", item: "https://smilepet.site" },
          {
            "@type": "ListItem",
            position: 2,
            name: "แจ้งหมาหาย แมวหาย 77 จังหวัด",
            item: "https://smilepet.site/find",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `จ.${province}`,
            item: provinceUrl,
          },
        ],
      },
      {
        "@type": "CollectionPage",
        name: `แจ้งหมาหาย แมวหาย จังหวัด${province}`,
        url: provinceUrl,
        description: `กระดานประกาศแจ้งหมาหาย แมวหาย และพบสัตว์หลงทางในจังหวัด${province}`,
      },
    ],
  };

  // Pick 12 neighboring / popular provinces for clean internal linking
  const otherProvinces = THAI_PROVINCES.filter((p) => p !== province).slice(0, 12);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700 hover:text-mint-700"
          >
            <ArrowLeft size={16} /> กลับหน้าหลัก SmilePet Find (77 จังหวัด)
          </Link>
          <Link
            href={`/find?province=${encodeURIComponent(province)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
          >
            <Plus size={14} /> ลงประกาศ จ.{province}
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Hero */}
        <section className="bg-gradient-to-br from-white via-mint-50/40 to-rose-50/30 rounded-3xl border border-mint-200/80 p-5 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold">
              <MapPin size={13} /> จังหวัด{province}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-mint-100 text-mint-800 text-xs font-bold">
              กำลังตามหา {activeLost.length} • พบหลง {activeFound.length} • กลับบ้านแล้ว {reunited.length}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            แจ้งหมาหาย แมวหาย จังหวัด{province} &amp; พบสัตว์เลี้ยงพลัดหลง
          </h1>

          <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
            ศูนย์รวมประกาศตามหาสุนัขหาย แมวหาย และพบสัตว์พลัดหลงในพื้นที่ <strong>จังหวัด{province}</strong>{" "}
            ลงประกาศฟรี ไม่มีค่าใช้จ่าย ปักหมุดพิกัด GPS บนแผนที่ สร้างรูปโปสเตอร์พร้อมเบอร์ติดต่อแชร์เข้ากลุ่มชุมชน{" "}
            {province} บน Facebook และ LINE ได้ทันที
          </p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              href={`/find?province=${encodeURIComponent(province)}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold shadow-xs"
            >
              <AlertCircle size={15} /> แจ้งสัตว์หาย / ดูแผนที่ จ.{province} <ArrowRight size={15} />
            </Link>
            <Link
              href="/find/poster"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-mint-50 border border-mint-200 hover:bg-mint-100 text-mint-800 text-xs sm:text-sm font-extrabold"
            >
              สร้างโปสเตอร์หมาหาย-แมวหาย ฟรี (A4 / โซเชียล)
            </Link>
            <Link
              href="/find"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold"
            >
              ดูประกาศทั้งหมด 77 จังหวัด
            </Link>
          </div>
        </section>

        {/* Active Posts in this province */}
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            ประกาศล่าสุดในจังหวัด{province} ({posts.length})
          </h2>

          {posts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center space-y-3">
              <p className="text-base font-bold text-slate-800">
                ยังไม่มีประกาศสัตว์หาย-พบหลงในจังหวัด{province}
              </p>
              <p className="text-xs sm:text-sm text-slate-500">
                หากน้องหมาหรือน้องแมวของคุณหายในพื้นที่ จ.{province} หรือพบสัตว์พลัดหลง สามารถกดลงประกาศฟรีได้ทันทีครับ
              </p>
              <Link
                href={`/find?province=${encodeURIComponent(province)}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-mint-600 hover:bg-mint-700 text-white text-xs sm:text-sm font-bold"
              >
                <Plus size={15} /> ลงประกาศฟรี จ.{province}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {posts.map((p) => {
                const isReunited = p.status === "reunited";
                return (
                  <Link
                    key={p.id}
                    href={`/find/${p.id}`}
                    className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:shadow-md hover:border-mint-300 transition flex flex-col"
                  >
                    <div className="relative h-48 bg-slate-100 overflow-hidden">
                      {p.imageUrl ? (
                        <>
                          <img
                            src={p.imageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 opacity-40"
                          />
                          <img
                            src={p.imageUrl}
                            alt={`${p.petName || p.species} หาย ${province}`}
                            className="relative w-full h-full object-contain group-hover:scale-[1.02] transition-transform"
                          />
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-mint-600 bg-mint-50">
                          {p.species === "แมว" ? (
                            <Cat size={36} />
                          ) : p.species === "นก" ? (
                            <Bird size={36} />
                          ) : (
                            <Dog size={36} />
                          )}
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shadow-xs ${
                          isReunited
                            ? "bg-emerald-600 text-white"
                            : p.type === "lost"
                              ? "bg-rose-600 text-white"
                              : "bg-mint-600 text-white"
                        }`}
                      >
                        {isReunited ? (
                          <>
                            <Heart size={11} /> กลับบ้านแล้ว
                          </>
                        ) : p.type === "lost" ? (
                          <>
                            <AlertCircle size={11} /> สัตว์หาย
                          </>
                        ) : (
                          <>
                            <PawPrint size={11} /> พบหลง
                          </>
                        )}
                      </span>
                    </div>

                    <div className="p-4 space-y-1.5">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {p.petName || getPetFallbackLabel(p.type, p.species)} ({p.species})
                      </h3>
                      {(p.breed || p.color) && (
                        <p className="text-xs text-slate-500 truncate">
                          {[p.breed, p.color].filter(Boolean).join(" • ")}
                        </p>
                      )}
                      <p className="text-xs font-semibold text-mint-700 flex items-center gap-1 truncate">
                        <MapPin size={12} className="shrink-0" />
                        {p.area ? `อ.${p.area} • ` : ""}
                        {p.location}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} /> {formatThaiDate(p.eventDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Phone size={12} /> {p.contactPhone}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Province SEO Guide & Internal Links */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            คำแนะนำเมื่อหมาหาย แมวหาย ในจังหวัด{province}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            หากน้องแมวหลุดออกจากบ้านในพื้นที่จังหวัด{province} แนะนำให้เดินค้นหาในรัศมี 50–100 เมตรรอบบ้านช่วงกลางคืนที่เงียบสงบ
            วางกระบะทรายหรือผ้าที่มีกลิ่นคุ้นเคยไว้หน้าบ้าน ส่วนสุนัขหายมักเดินตามถนนหรือแหล่งชุมชนในระยะ 1–3 กิโลเมตร
            ควรลงประกาศพร้อมปักหมุดและแจ้งคลินิกสัตวแพทย์ใกล้จุดหายทันที
          </p>

          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500 mb-2">พื้นที่จังหวัดอื่นๆ:</p>
            <div className="flex flex-wrap gap-1.5">
              {otherProvinces.map((pv) => (
                <Link
                  key={pv}
                  href={`/find/province/${encodeURIComponent(pv)}`}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-mint-100 text-[11px] font-semibold text-slate-700 hover:text-mint-800 transition"
                >
                  แจ้งสัตว์หาย {pv}
                </Link>
              ))}
              <Link
                href="/find"
                className="px-2.5 py-1 rounded-lg bg-mint-50 text-[11px] font-bold text-mint-700 hover:bg-mint-100"
              >
                ดูครบ 77 จังหวัด →
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
