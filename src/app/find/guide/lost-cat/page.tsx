import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Cat, CheckCircle2, MapPin, Plus } from "lucide-react";

export const metadata: Metadata = {
  title: "แมวหายทำยังไง? 7 วิธีตามหาแมวหายให้เจอไวใน 24 ชั่วโมง | SmilePet Find",
  description:
    "คู่มือฉบับสัตวแพทย์: แมวหายออกจากบ้านทำยังไงดี? รวม 7 วิธีตามหาแมวหายให้เจอไวที่สุด รัศมีการซ่อนตัวของแมว วิธีใช้กลิ่นล่อ และช่องทางแจ้งแมวหายฟรี 77 จังหวัดพร้อมสร้างโปสเตอร์",
  keywords: [
    "แมวหายทำยังไง",
    "วิธีตามหาแมวหาย",
    "แมวหายออกจากบ้าน",
    "แจ้งแมวหาย",
    "ประกาศแมวหาย",
    "ตามหาแมวหาย 24 ชั่วโมง",
    "SmilePet Find",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/guide/lost-cat",
  },
};

const STEPS = [
  {
    title: "1. ค้นหารอบบ้านและรัศมี 50–100 เมตรก่อน (แมวมักไม่หนีไกล)",
    body: "แมวเลี้ยงระบบปิดเมื่อตกใจจะไม่วิ่งหนีไกลเหมือนสุนัข แต่มักมุดซ่อนตัวเงียบๆ ในที่มืดและแคบ เช่น ใต้ท้องรถ, ช่องแอร์, โพรงหญ้า, ใต้บันได, หรือโรงรถเพื่อนบ้านภายในระยะ 3–5 หลังคาเรือน",
  },
  {
    title: "2. ลงประกาศแจ้งแมวหาย + ปักหมุด GPS ทันที",
    body: "ยิ่งประกาศเร็วในชั่วโมงแรก โอกาสได้คืนยิ่งสูง เลือกรูปที่เห็นหน้าและลายขนชัดเจน ลงจุดหายล่าสุดและเบอร์โทรที่ติดต่อได้ตลอด 24 ชม. บน SmilePet Find ฟรี",
  },
  {
    title: "3. ดาวน์โหลดรูป Poster แชร์เข้ากลุ่ม Facebook และ LINE หมู่บ้าน",
    body: "ส่งภาพประกาศเข้ากลุ่มชุมชนในเขต/อำเภอ, กลุ่มหอพัก, และเพจคนรักแมวในจังหวัดของคุณ พร้อมฝาก รปภ. วินมอเตอร์ไซค์ และร้านชำปากซอยช่วยดู",
  },
  {
    title: "4. เดินตามหาช่วงกลางคืน (21:00–03:00 น.) พร้อมไฟฉาย",
    body: "ตอนกลางวันเสียงรถและคนทำให้แมวกลัวไม่กล้าส่งเสียงร้อง แต่ตอนดึกที่เงียบสงบ แมวจะกล้าขานรับเสียงเจ้าของ แนะนำส่องไฟฉายต่ำๆ ตามใต้รถและพุ่มไม้เพื่อสังเกตแสงสะท้อนจากดวงตาแมว",
  },
  {
    title: "5. วางสิ่งของคุ้นกลิ่นและอาหารกลิ่นแรงไว้หน้าบ้าน",
    body: "นำเสื้อผ้าเจ้าของที่ใส่แล้ว ผ้าห่ม หรือของเล่นที่น้องชอบมาวางหน้าประตูบ้านร่วมกับอาหารเปียกกลิ่นแรง (เช่น ปลาทู/ทูน่า) และเปิดช่องทางให้น้องกลับเข้ามาได้",
  },
  {
    title: "6. แจ้งคลินิกสัตวแพทย์และร้านอาบน้ำตัดขนใกล้เคียง",
    body: "หากมีพลเมืองดีพบน้องแมวบาดเจ็บหรือหลงทาง มักจะพามาที่คลินิกสัตว์ใกล้จุดพบ ควรส่งรูปน้องและเบอร์ติดต่อฝากไว้กับคลินิกรักษาสัตว์ในรัศมี 3–5 กม.",
  },
  {
    title: "7. ระวังมิจฉาชีพแอบอ้างเจอน้อง",
    body: "หากมีคนโทรมาอ้างว่าเจอน้องแล้วขอให้โอนเงินค่ารถหรือเงินสินน้ำใจล่วงหน้า ห้ามโอนเด็ดขาด ให้ขอดูวิดีโอคอลหรือรูปถ่ายปัจจุบันที่มีตำหนิตรงกันและนัดรับตัวจริงเท่านั้น",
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
          name: "วิธีตามหาแมวหาย",
          item: "https://smilepet.site/find/guide/lost-cat",
        },
      ],
    },
    {
      "@type": "HowTo",
      name: "7 วิธีตามหาแมวหายให้เจอไวใน 24 ชั่วโมง",
      description: "ขั้นตอนปฏิบัติเมื่อแมวหายออกจากบ้านเพื่อเพิ่มโอกาสตามหาน้องกลับบ้านได้เร็วที่สุด",
      step: STEPS.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: s.body,
      })),
    },
  ],
};

export default function LostCatGuidePage() {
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
            <Plus size={14} /> แจ้งแมวหายฟรี
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-7 sm:py-10 space-y-6">
        <article className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-50 text-mint-800 text-xs font-bold border border-mint-200">
              <Cat size={14} /> คู่มือตามหาแมวหาย
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
              แมวหายทำยังไง? 7 วิธีตามหาแมวหายให้เจอไวใน 24 ชั่วโมง
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              เมื่อน้องแมวหลุดออกจากบ้าน สิ่งสำคัญที่สุดคือตั้งสติและลงมือค้นหาอย่างถูกวิธีใน 24 ชั่วโมงแรก
              เพราะพฤติกรรมของแมวที่ตกใจจะแตกต่างจากสุนัขอย่างชัดเจน นี่คือ 7 ขั้นตอนที่ได้ผลจริงจากประสบการณ์คลินิกสัตวแพทย์ครับ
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
              <h2 className="text-base font-extrabold">กำลังตามหาน้องแมวอยู่ใช่ไหม?</h2>
              <p className="text-xs text-slate-300">
                ลงประกาศฟรี 77 จังหวัด พร้อมปักหมุดแผนที่และดาวน์โหลดรูป Poster แชร์ Facebook/LINE ทันที
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/find/post?type=lost"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-mint-500 hover:bg-mint-600 text-white text-xs font-extrabold"
              >
                แจ้งแมวหายทันที <ArrowRight size={14} />
              </Link>
              <Link
                href="/find/poster/cat"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
              >
                สร้างโปสเตอร์แมวหายฟรี
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-4">
              <Link href="/find/guide/lost-dog" className="font-bold text-mint-700 hover:underline">
                อ่านคู่มือ: หมาหายทำยังไง? →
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
