import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MapPin, Plus } from "lucide-react";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";

export const metadata: Metadata = {
  title: {
    absolute: "แจ้งหมาหาย แมวหาย 77 จังหวัดทั่วไทย | เลือกจังหวัด — SmilePet Find",
  },
  description:
    "รวมศูนย์แจ้งหมาหาย แมวหาย และพบสัตว์เลี้ยงพลัดหลงครบทั้ง 77 จังหวัดทั่วประเทศไทย แบ่งตามภูมิภาค ลงประกาศฟรี ปักหมุดแผนที่ และสร้างโปสเตอร์แชร์ได้ทันที",
  keywords: [
    "แจ้งหมาหาย 77 จังหวัด",
    "แจ้งแมวหาย 77 จังหวัด",
    "ศูนย์ตามหาสัตว์หาย ทั่วประเทศ",
    "หมาหาย แมวหาย",
    "SmilePet Find",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/province",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find/province",
    title: "แจ้งหมาหาย แมวหาย 77 จังหวัดทั่วไทย | SmilePet Find",
    description:
      "เลือกจังหวัดเพื่อดูประกาศหมาหาย แมวหาย และพบสัตว์หลงทางทั่วไทย 77 จังหวัด ฟรี",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "SmilePet Find — แจ้งหมาหาย แมวหาย 77 จังหวัดทั่วไทย",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "แจ้งหมาหาย แมวหาย 77 จังหวัดทั่วไทย | SmilePet Find",
    description:
      "เลือกจังหวัดเพื่อดูประกาศหมาหาย แมวหาย และพบสัตว์หลงทางทั่วไทย 77 จังหวัด ฟรี",
    images: ["https://smilepet.site/og-find.png"],
  },
};

const REGIONS: { name: string; provinces: string[] }[] = [
  {
    name: "กรุงเทพฯ และภาคกลาง",
    provinces: [
      "กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "สมุทรสงคราม",
      "นครปฐม", "พระนครศรีอยุธยา", "อ่างทอง", "ลพบุรี", "สิงห์บุรี", "ชัยนาท", "สระบุรี",
      "นครนายก", "สุพรรณบุรี", "นครสวรรค์", "อุทัยธานี", "กำแพงเพชร", "พิจิตร", "พิษณุโลก",
      "เพชรบูรณ์", "สุโขทัย",
    ],
  },
  {
    name: "ภาคตะวันออกเฉียงเหนือ (อีสาน)",
    provinces: [
      "มหาสารคาม", "ขอนแก่น", "นครราชสีมา", "อุดรธานี", "อุบลราชธานี", "ร้อยเอ็ด", "กาฬสินธุ์",
      "บุรีรัมย์", "สุรินทร์", "ศรีสะเกษ", "ชัยภูมิ", "เลย", "หนองคาย", "หนองบัวลำภู",
      "บึงกาฬ", "สกลนคร", "นครพนม", "มุกดาหาร", "ยโสธร", "อำนาจเจริญ",
    ],
  },
  {
    name: "ภาคเหนือ",
    provinces: [
      "เชียงใหม่", "เชียงราย", "ลำปาง", "ลำพูน", "แม่ฮ่องสอน", "น่าน", "พะเยา", "แพร่", "อุตรดิตถ์",
    ],
  },
  {
    name: "ภาคตะวันออก",
    provinces: ["ชลบุรี", "ระยอง", "จันทบุรี", "ตราด", "ฉะเชิงเทรา", "ปราจีนบุรี", "สระแก้ว"],
  },
  {
    name: "ภาคตะวันตก",
    provinces: ["กาญจนบุรี", "ตาก", "ประจวบคีรีขันธ์", "เพชรบุรี", "ราชบุรี"],
  },
  {
    name: "ภาคใต้",
    provinces: [
      "ภูเก็ต", "สงขลา", "สุราษฎร์ธานี", "นครศรีธรรมราช", "กระบี่", "พังงา", "ตรัง",
      "พัทลุง", "ชุมพร", "ระนอง", "สตูล", "ปัตตานี", "ยะลา", "นราธิวาส",
    ],
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "SmilePet", item: "https://smilepet.site" },
    { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
    {
      "@type": "ListItem",
      position: 3,
      name: "77 จังหวัดทั่วไทย",
      item: "https://smilepet.site/find/province",
    },
  ],
};

export default function AllProvincesPage() {
  const validSet = new Set(THAI_PROVINCES);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      <header className="bg-white border-b border-slate-100 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 hover:text-mint-700"
          >
            <ArrowLeft size={16} /> SmilePet Find
          </Link>
          <Link
            href="/find/post"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Plus size={14} /> ลงประกาศฟรี
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            แจ้งหมาหาย แมวหาย แยกตามจังหวัด (ครบ 77 จังหวัดทั่วไทย)
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            เลือกจังหวัดของคุณเพื่อดูประกาศสัตว์เลี้ยงหายและพบสัตว์หลงล่าสุดในพื้นที่ หรือลงประกาศตามหาฟรี
          </p>
        </div>

        <div className="space-y-5">
          {REGIONS.map((region) => (
            <section
              key={region.name}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <MapPin size={15} className="text-mint-600" />
                {region.name}
              </h2>
              <div className="flex flex-wrap gap-2">
                {region.provinces
                  .filter((p) => validSet.has(p))
                  .map((pv) => (
                    <Link
                      key={pv}
                      href={`/find/province/${encodeURIComponent(pv)}`}
                      className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-mint-50 border border-slate-200/80 hover:border-mint-300 text-xs font-semibold text-slate-700 hover:text-mint-800 transition"
                    >
                      หมา-แมวหาย {pv}
                    </Link>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
