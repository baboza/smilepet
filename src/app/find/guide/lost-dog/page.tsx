import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Dog, MapPin, Plus } from "lucide-react";

export const metadata: Metadata = {
  title: "หมาหายทำยังไง? 6 ขั้นตอนตามหาสุนัขหาย + แจ้งประกาศฟรี 77 จังหวัด | SmilePet Find",
  description:
    "สุนัขหายออกจากบ้านทำยังไงดี? รวม 6 วิธีตามหาหมาหายให้เจอไว รัศมีที่สุนัขมักเดินไป วิธีกระจายข่าวผ่าน Poster และลงประกาศแจ้งหมาหายฟรี 77 จังหวัดทั่วไทย",
  keywords: [
    "หมาหายทำยังไง",
    "วิธีตามหาหมาหาย",
    "สุนัขหายออกจากบ้าน",
    "แจ้งหมาหาย",
    "ประกาศหมาหาย",
    "ตามหาสุนัขหาย",
    "SmilePet Find",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/guide/lost-dog",
  },
};

const STEPS = [
  {
    title: "1. ออกตามหาทันทีในรัศมี 1–3 กิโลเมตรตามเส้นทางที่เคยพาเดินเล่น",
    body: "ต่างจากแมวที่ชอบซ่อน สุนัขที่หลุดออกจากบ้านมักจะวิ่งตามกลิ่นหรือเดินต่อไปตามถนน ซอย ร้านอาหาร หรือสวนสาธารณะที่เคยพาไปเดินเล่น ควรรีบออกขับรถหรือเดินเรียกชื่อทันที",
  },
  {
    title: "2. ลงประกาศแจ้งหมาหาย + ปักหมุดจุดหายล่าสุดทันที",
    body: "ลงรูปถ่ายที่เห็นขนาดตัว สีขน และปลอกคอชัดเจนบน SmilePet Find พร้อมปักหมุดพิกัด GPS เพื่อให้คนในละแวกใกล้เคียงที่พบเห็นสามารถส่งเบาะแสหรือโทรแจ้งได้ทันที",
  },
  {
    title: "3. ดาวน์โหลดรูป Poster แชร์เข้ากลุ่ม Facebook จังหวัดและกลุ่มคนรักสุนัข",
    body: "สุนัขมักเดินไปตามแหล่งชุมชน เช่น ตลาดสด หน้าเซเว่น ปั๊มน้ำมัน หรือวัด แนะนำแชร์ Poster เข้ากลุ่มข่าวท้องถิ่นในจังหวัดและส่งให้เพื่อนบ้านช่วยกระจายข่าว",
  },
  {
    title: "4. ตรวจสอบตามร้านอาหาร ตลาด และคลินิกสัตว์ใกล้เคียง",
    body: "เมื่อสุนัขหิวหรือเหนื่อย มักจะเข้าไปขออาหารตามร้านข้าวหรือตลาดสด และหากมีพลเมืองดีเก็บได้หรือน้องถูกรถเฉี่ยวชน มักถูกพาไปคลินิกสัตวแพทย์ใกล้จุดหาย",
  },
  {
    title: "5. ตรวจสอบประกาศ 'พบสัตว์หลง' ที่อาจเป็นน้องตัวเดียวกัน",
    body: "หลายครั้งมีพลเมืองดีรับน้องไปดูแลชั่วคราวแล้วลงประกาศตามหาเจ้าของไว้ สามารถใช้ระบบค้นหาตามจังหวัดและฟีเจอร์จับคู่ประกาศคล้ายกันบน SmilePet Find เพื่อเช็กได้ทันที",
  },
  {
    title: "6. ระวังมิจฉาชีพแอบอ้างและห้ามโอนเงินล่วงหน้า",
    body: "หากมีผู้โทรมาอ้างว่าเจอน้องแล้วให้โอนเงินค่าไถ่หรือค่าเดินทางก่อน ห้ามโอนเงินเด็ดขาด ต้องขอดูวิดีโอคอลยืนยันตัวน้องจริงและนัดรับในที่สาธารณะที่ปลอดภัยเท่านั้น",
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "SmilePet", item: "https://smilepet.site" },
        { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
        {
          "@type": "ListItem",
          position: 3,
          name: "วิธีตามหาหมาหาย",
          item: "https://smilepet.site/find/guide/lost-dog",
        },
      ],
    },
    {
      "@type": "HowTo",
      name: "6 ขั้นตอนตามหาหมาหายให้เจอไว",
      description: "แนวทางปฏิบัติเมื่อสุนัขหลุดออกจากบ้านเพื่อเพิ่มโอกาสพาน้องกลับบ้านอย่างปลอดภัย",
      step: STEPS.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: s.body,
      })),
    },
  ],
};

export default function LostDogGuidePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      <header className="bg-white border-b border-slate-100 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 hover:text-mint-700"
          >
            <ArrowLeft size={16} /> SmilePet Find
          </Link>
          <Link
            href="/find/post?type=lost"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
          >
            <Plus size={14} /> แจ้งหมาหายฟรี
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-7 sm:py-10 space-y-6">
        <article className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-50 text-mint-800 text-xs font-bold border border-mint-200">
              <Dog size={14} /> คู่มือตามหาหมาหาย
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
              หมาหายทำยังไง? 6 ขั้นตอนตามหาสุนัขหายให้เจอไวที่สุด
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              สุนัขที่หลุดออกจากบ้านสามารถเดินหรือวิ่งไปได้ไกลกว่าแมว การออกตามหาให้ถูกทิศทางควบคู่กับการกระจายข่าวออนไลน์และปักหมุดแผนที่
              จะช่วยให้พลเมืองดีในพื้นที่ใกล้เคียงสังเกตเห็นและแจ้งเบาะแสกลับมาได้เร็วที่สุดครับ
            </p>
          </div>

          <div className="space-y-4">
            {STEPS.map((step) => (
              <div
                key={step.title}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5"
              >
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-start gap-2">
                  <CheckCircle2 size={17} className="text-mint-600 shrink-0 mt-0.5" />
                  <span>{step.title}</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-6">
                  {step.body}
                </p>
              </div>
            ))}
          </div>

          {/* CTA Box */}
          <div className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-extrabold">กำลังตามหาน้องหมาอยู่ใช่ไหม?</h2>
              <p className="text-xs text-slate-300">
                ลงประกาศฟรี 77 จังหวัด ปักหมุดแผนที่ และดาวน์โหลดรูป Poster แชร์เข้ากลุ่ม Facebook/LINE ทันที
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/find/post?type=lost"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-mint-500 hover:bg-mint-600 text-white text-xs font-extrabold"
              >
                แจ้งหมาหายทันที <ArrowRight size={14} />
              </Link>
              <Link
                href="/find/poster"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
              >
                สร้างโปสเตอร์ฟรี
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-4">
              <Link href="/find/guide/lost-cat" className="font-bold text-mint-700 hover:underline">
                อ่านคู่มือ: แมวหายทำยังไง? →
              </Link>
              <Link href="/find/guide/found-pet" className="font-bold text-mint-700 hover:underline">
                พบสัตว์หลงทำไงดี? →
              </Link>
            </div>
            <Link
              href="/find/province"
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"
            >
              <MapPin size={13} /> ดูประกาศแยกตาม 77 จังหวัด
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
