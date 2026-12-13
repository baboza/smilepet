import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PawPrint, Plus } from "lucide-react";

export const metadata: Metadata = {
  title: {
    absolute: "พบหมาหลง แมวหลง ทำไงดี? 5 ขั้นตอนช่วยน้องตามหาเจ้าของ | SmilePet Find",
  },
  description:
    "เก็บหมาหลง แมวหลงได้ทำยังไง? คู่มือ 5 ขั้นตอนจากสัตวแพทย์ในการดูแลเบื้องต้น ตรวจไมโครชิป ลงประกาศพบสัตว์หลงปักหมุดแผนที่ และส่งมอบน้องคืนเจ้าของตัวจริงอย่างปลอดภัย",
  keywords: [
    "พบหมาหลง ทำไงดี",
    "พบแมวหลง ทำไงดี",
    "เก็บหมาหลงได้ ทำไงดี",
    "เก็บแมวหลงได้ ทำไงดี",
    "แจ้งพบสัตว์หลง",
    "ตามหาเจ้าของหมาหลง แมวหลง",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/guide/found-pet",
  },
  openGraph: {
    type: "article",
    locale: "th_TH",
    url: "https://smilepet.site/find/guide/found-pet",
    title: "พบหมาหลง แมวหลง ทำไงดี? 5 ขั้นตอนช่วยน้องตามหาเจ้าของ",
    description:
      "วิธีดูแลเบื้องต้น ตรวจหาไมโครชิป ลงประกาศพบสัตว์หลงฟรี 77 จังหวัด และวิธีตรวจสอบเจ้าของตัวจริงอย่างปลอดภัย",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "คู่มือพบหมาหลง แมวหลง ทำไงดี — SmilePet Find",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "พบหมาหลง แมวหลง ทำไงดี? 5 ขั้นตอนช่วยน้องตามหาเจ้าของ",
    description:
      "วิธีดูแลเบื้องต้นและลงประกาศพบสัตว์หลงฟรี 77 จังหวัด พร้อมปักหมุดแผนที่บน SmilePet Find",
    images: ["https://smilepet.site/og-find.png"],
  },
};

const STEPS = [
  {
    title: "1. ประเมินความปลอดภัยและพาน้องออกจากจุดอันตราย",
    body: "เข้าหาน้องอย่างช้าๆ ด้วยน้ำเสียงนุ่มนวล หลีกเลี่ยงการวิ่งไล่หรือคว้าจับกะทันหันเพราะสัตว์ที่หลงทางมักหวาดกลัวและอาจกัดหรือวิ่งออกถนน ให้ใช้ขนมหรืออาหารล่อเข้าพื้นที่ปลอดภัยและเตรียมน้ำสะอาดให้ดื่มก่อน",
  },
  {
    title: "2. ตรวจดูป้ายชื่อ ปลอกคอ และพาไปสแกนไมโครชิป",
    body: "สังเกตปลอกคอ ป้ายชื่อ เบอร์โทร หรือ QR Code ที่ติดตัวน้อง หากไม่มี สามารถพาน้องไปที่คลินิกสัตวแพทย์หรือโรงพยาบาลสัตว์ใกล้เคียงเพื่อขอสแกนไมโครชิป (ส่วนใหญ่ให้บริการสแกนฟรี) ซึ่งอาจมีข้อมูลติดต่อเจ้าของบันทึกอยู่",
  },
  {
    title: "3. ถ่ายรูปให้ชัด แล้วลงประกาศ 'พบสัตว์หลง' พร้อมปักหมุดทันที",
    body: "ถ่ายรูปใบหน้า ลำตัว และจุดสังเกตเด่นๆ (แนะให้เก็บตำหนิเฉพาะบางจุดไว้เป็นความลับเพื่อใช้ยืนยันเจ้าของตัวจริง) จากนั้นลงประกาศประเภท 'พบสัตว์หลง' บน SmilePet Find พร้อมปักหมุดจุดที่พบ ระบบจะช่วยจับคู่กับประกาศตามหาในพื้นที่ใกล้เคียงให้อัตโนมัติ",
  },
  {
    title: "4. แชร์รูปโปสเตอร์เข้ากลุ่มชุมชนในพื้นที่และแจ้งคลินิกใกล้เคียง",
    body: "กดดาวน์โหลดรูป Poster จากหน้าประกาศไปแชร์ในกลุ่ม Facebook ประจำอำเภอ/จังหวัด และกลุ่มไลน์หมู่บ้าน รวมถึงฝากรูปไว้ที่คลินิกสัตว์หรือร้านเพ็ทช็อปละแวกจุดที่พบ เพราะเจ้าของที่กำลังตามหามักไปสอบถามตามจุดเหล่านี้เป็นอันดับแรก",
  },
  {
    title: "5. ตรวจสอบเจ้าของตัวจริงก่อนส่งมอบน้องคืน",
    body: "เมื่อมีคนติดต่อขอรับน้องคืน ให้ขอหลักฐานยืนยันความเป็นเจ้าของ เช่น รูปถ่ายคู่กับน้องในโทรศัพท์ สมุดวัคซีน หรือถามถึงตำหนิ/ลักษณะเฉพาะที่ไม่ได้ลงไว้ในประกาศ และนัดรับในที่สาธารณะที่มีคนพลุกพล่านเพื่อความปลอดภัย",
  },
];

const GUIDE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "HowTo",
      name: "พบหมาหลง แมวหลง ทำไงดี? 5 ขั้นตอนช่วยน้องตามหาเจ้าของ",
      description:
        "ขั้นตอนการดูแลสัตว์พลัดหลงเบื้องต้นและประกาศตามหาเจ้าของอย่างปลอดภัย",
      step: STEPS.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: s.body,
      })),
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "เก็บหมาหลงหรือแมวหลงได้ ควรแจ้งที่ไหน?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "สามารถลงประกาศ 'พบสัตว์หลง' ฟรีได้ทันทีที่ smilepet.site/find/post?type=found พร้อมปักหมุดจุดที่พบ เพื่อให้ระบบจับคู่กับประกาศสัตว์หายใกล้เคียง และดาวน์โหลดรูปโปสเตอร์แชร์เข้ากลุ่ม Facebook ชุมชนในพื้นที่ได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "จะรู้ได้อย่างไรว่าคนที่ติดต่อมาเป็นเจ้าของสัตว์เลี้ยงตัวจริง?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "ควรขอดูรูปถ่ายน้องในโทรศัพท์มือถือ สมุดประวัติวัคซีน หรือสอบถามจุดตำหนิเฉพาะตัวที่ไม่ได้เปิดเผยในประกาศสาธารณะ และสังเกตปฏิกิริยาของน้องเมื่อเจอเจ้าของ",
          },
        },
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "หน้าแรก", item: "https://smilepet.site" },
        { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
        {
          "@type": "ListItem",
          position: 3,
          name: "คู่มือพบหมาหลง แมวหลง ทำไงดี",
          item: "https://smilepet.site/find/guide/found-pet",
        },
      ],
    },
  ],
};

export default function FoundPetGuidePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(GUIDE_JSON_LD) }}
      />

      <header className="bg-white/95 backdrop-blur-md border-b border-slate-100 sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> SmilePet Find
          </Link>
          <Link
            href="/find/post?type=found"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold"
          >
            <Plus size={14} /> แจ้งพบสัตว์หลงฟรี
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-7 sm:py-10 space-y-6">
        <article className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-50 text-mint-800 text-xs font-bold border border-mint-200">
              <PawPrint size={14} /> คู่มือพลเมืองดี • พบสัตว์หลงทาง
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
              พบหมาหลง แมวหลง ทำไงดี? 5 ขั้นตอนช่วยน้องตามหาเจ้าของ
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              หากคุณพบสุนัขหรือแมวพลัดหลงที่มีลักษณะเหมือนสัตว์มีเจ้าของ (เช่น ใส่ปลอกคอ เชื่อง หรือขนสะอาด)
              การช่วยเหลืออย่างถูกวิธีและลงประกาศปักหมุดในจุดที่พบจะช่วยให้น้องได้กลับสู่อ้อมกอดเจ้าของได้เร็วที่สุดครับ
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
              <h2 className="text-base font-extrabold">กำลังช่วยดูแลน้องหลงทางอยู่ใช่ไหม?</h2>
              <p className="text-xs text-slate-300">
                ลงประกาศพบสัตว์หลงฟรี 77 จังหวัด ระบบช่วยจับคู่ประกาศตามหาใกล้เคียงให้อัตโนมัติ
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/find/post?type=found"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-mint-500 hover:bg-mint-600 text-white text-xs font-extrabold"
              >
                แจ้งพบสัตว์หลงทันที <ArrowRight size={14} />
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
                คู่มือ: แมวหายทำยังไง? →
              </Link>
              <Link href="/find/guide/lost-dog" className="font-bold text-mint-700 hover:underline">
                คู่มือ: หมาหายทำยังไง? →
              </Link>
            </div>
            <Link
              href="/find/province"
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"
            >
              <MapPin size={13} /> ดูประกาศแยก 77 จังหวัด
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
