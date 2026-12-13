import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "SmilePet Find | แจ้งหมาหาย แมวหาย พบสัตว์หลง ทั่วไทย 77 จังหวัด",
    template: "%s | SmilePet Find",
  },
  description:
    "SmilePet Find ศูนย์แจ้งหมาหาย แมวหาย ประกาศตามหาสัตว์เลี้ยงหาย พบสัตว์หลงทาง ฟรี 77 จังหวัดทั่วประเทศ ปักหมุดแผนที่จุดหายล่าสุด สร้างรูปโปสเตอร์แชร์ Facebook/LINE และแจ้งเบาะแสได้ทันที ใช้งานง่ายบนมือถือ",
  keywords: [
    "แจ้งหมาหาย",
    "แจ้งแมวหาย",
    "หมาหาย",
    "แมวหาย",
    "ตามหาสัตว์เลี้ยงหาย",
    "ประกาศสัตว์หาย",
    "พบหมาหลง",
    "พบแมวหลง",
    "แจ้งสัตว์หาย ออนไลน์",
    "สร้างโปสเตอร์หมาหาย แมวหาย",
    "ศูนย์ตามหาสัตว์หาย ทั่วประเทศ",
  ],
  alternates: {
    canonical: "https://smilepet.site/find",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find",
    title: "SmilePet Find | แจ้งหมาหาย แมวหาย พบสัตว์หลง ทั่วไทย 77 จังหวัด",
    description:
      "ลงประกาศแจ้งหมาหาย แมวหาย ฟรีทั่วประเทศ ปักหมุดแผนที่ สร้างโปสเตอร์แชร์ Facebook/LINE และแจ้งเบาะแสได้ทันที",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "SmilePet Find — แจ้งหมาหาย แมวหาย พบสัตว์หลง ทั่วไทย 77 จังหวัด",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SmilePet Find | แจ้งหมาหาย แมวหาย พบสัตว์หลง ทั่วไทย 77 จังหวัด",
    description:
      "ลงประกาศแจ้งหมาหาย แมวหาย ฟรีทั่วประเทศ ปักหมุดแผนที่ สร้างโปสเตอร์แชร์ Facebook/LINE และแจ้งเบาะแสได้ทันที",
    images: ["https://smilepet.site/og-find.png"],
  },
};

const LOST_FOUND_FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "SmilePet Find — ศูนย์แจ้งหมาหาย แมวหาย ทั่วไทย 77 จังหวัด",
      url: "https://smilepet.site/find",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "THB",
      },
      description:
        "แพลตฟอร์มแจ้งสัตว์เลี้ยงหาย พบสัตว์หลง ปักหมุดแผนที่ และสร้างรูปโปสเตอร์ประกาศตามหาสัตว์หายฟรีทั่วประเทศไทย",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "แจ้งหมาหาย แมวหาย ออนไลน์ฟรี ได้ที่ไหน?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "สามารถลงประกาศแจ้งหมาหาย แมวหาย หรือพบสัตว์หลงทางได้ฟรีที่ smilepet.site/find รองรับครบ 77 จังหวัดทั่วไทย ปักหมุดแผนที่จุดที่หายและดาวน์โหลดรูปโปสเตอร์แชร์ลง Facebook หรือ LINE ได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "หมาหาย แมวหาย ควรทำอย่างไรใน 24 ชั่วโมงแรก?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "1. ลงประกาศพร้อมรูปถ่ายและปักหมุดพิกัดทันที 2. ดาวน์โหลดรูป Poster แชร์เข้ากลุ่มชุมชนในพื้นที่ 3. เดินหาบริเวณใกล้บ้านช่วงกลางคืนที่เงียบสงบ (โดยเฉพาะแมวมักซ่อนตัวในรัศมี 50–100 เมตร) 4. แจ้งคลินิกสัตวแพทย์และร้านอาบน้ำตัดขนใกล้เคียง",
          },
        },
        {
          "@type": "Question",
          name: "สร้างรูปโปสเตอร์ตามหาหมาหาย แมวหาย ทำยังไง?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "เพียงกรอกข้อมูลและอัปโหลดรูปในหน้าแจ้งสัตว์หาย แล้วกดปุ่ม Poster ระบบจะสร้างภาพประกาศพร้อมเบอร์โทรและพิกัดขนาดพอดีสำหรับแชร์ Facebook และ LINE ให้อัตโนมัติฟรี",
          },
        },
      ],
    },
  ],
};

export default function LostFoundLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(LOST_FOUND_FAQ_JSON_LD) }}
      />
      {children}
    </>
  );
}
