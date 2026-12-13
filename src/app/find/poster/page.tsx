import type { Metadata } from "next";
import { PosterBuilderClient } from "@/components/lost-found/PosterBuilderClient";

export const metadata: Metadata = {
  title: "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี — ทำป้ายประกาศตามหาสัตว์เลี้ยงหาย",
  description:
    "เครื่องมือสร้างโปสเตอร์หมาหาย แมวหาย และป้ายประกาศพบสัตว์หลงทาง ฟรี 100% ไม่ต้องล็อกอิน รองรับรูปแนวตั้ง-แนวนอน ดาวน์โหลดรูปชัดพร้อมเบอร์โทรและพิกัดแชร์ Facebook/LINE หรือปริ้นท์ A4 ได้ทันที",
  keywords: [
    "สร้างโปสเตอร์หมาหาย",
    "สร้างโปสเตอร์แมวหาย",
    "ทำป้ายหมาหาย",
    "ทำป้ายแมวหาย",
    "ใบปลิวหมาหาย",
    "ทำประกาศหมาหาย แมวหาย ฟรี",
    "โปสเตอร์ตามหาสัตว์เลี้ยงหาย",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/poster",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find/poster",
    title: "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี — ไม่ต้องล็อกอิน | SmilePet Find",
    description:
      "ทำป้ายประกาศตามหาหมาหาย แมวหาย ฟรีใน 10 วินาที ดาวน์โหลดรูปขนาดมาตรฐานแชร์ลง Facebook, LINE หรือปริ้นท์ติดประกาศได้ทันที",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี — SmilePet Find",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี | SmilePet Find",
    description:
      "ทำป้ายประกาศตามหาหมาหาย แมวหาย ฟรีไม่ต้องล็อกอิน ดาวน์โหลดรูปแชร์ Facebook/LINE ได้ทันที",
    images: ["https://smilepet.site/og-find.png"],
  },
};

const POSTER_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "เครื่องมือสร้างโปสเตอร์หมาหาย แมวหาย ฟรี — SmilePet Find",
      url: "https://smilepet.site/find/poster",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "THB",
      },
      description:
        "เครื่องมือสร้างรูปโปสเตอร์และป้ายประกาศตามหาสุนัขหาย แมวหาย ฟรีไม่ต้องสมัครสมาชิก ดาวน์โหลดแชร์ Facebook และ LINE ได้ทันที",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "หน้าแรก", item: "https://smilepet.site" },
        { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
        {
          "@type": "ListItem",
          position: 3,
          name: "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี",
          item: "https://smilepet.site/find/poster",
        },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "สร้างโปสเตอร์หมาหาย แมวหาย ออนไลน์ฟรีได้ที่ไหน?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "สามารถสร้างโปสเตอร์หมาหาย แมวหาย และป้ายพบสัตว์หลงได้ฟรีที่ smilepet.site/find/poster โดยไม่ต้องสมัครสมาชิกหรือล็อกอิน เพียงเลือกรูปและกรอกข้อมูลแล้วกดดาวน์โหลดเป็นไฟล์ภาพ PNG ความละเอียดสูงเพื่อแชร์ Facebook, LINE หรือสั่งพิมพ์ A4 ได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "ป้ายประกาศหมาหาย แมวหาย ควรใส่ข้อมูลอะไรบ้าง?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "ควรใส่รูปถ่ายที่เห็นหน้าและสีขนชัดเจน ชื่อสัตว์เลี้ยง สายพันธุ์ สีขนหรือปลอกคอ จุดที่หายล่าสุดพร้อมจังหวัด วันที่หาย เบอร์โทรศัพท์ตัวใหญ่ที่มองเห็นชัดเจน และคำแนะนำหากน้องขี้ตกใจเช่น ห้ามไล่จับให้โทรแจ้งทันที",
          },
        },
      ],
    },
  ],
};

export default function LostPetPosterPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(POSTER_JSON_LD) }}
      />
      <PosterBuilderClient />
    </>
  );
}
