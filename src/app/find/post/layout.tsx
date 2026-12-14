import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    absolute:
      "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี — ปักหมุดแผนที่ & สร้างโปสเตอร์ | SmilePet Find",
  },
  description:
    "ลงประกาศหมาหาย ประกาศแมวหาย และพบสัตว์เลี้ยงพลัดหลง ฟรี 100% ครบ 77 จังหวัดทั่วไทย แนบได้สูงสุด 3 รูป ปักหมุดพิกัด GPS บนแผนที่ สร้างรูปโปสเตอร์แชร์ Facebook/LINE และจับคู่ประกาศใกล้เคียงอัตโนมัติ",
  keywords: [
    "ประกาศหมาหาย",
    "ประกาศแมวหาย",
    "ลงประกาศหมาหาย",
    "ลงประกาศแมวหาย",
    "ประกาศสัตว์เลี้ยงหาย ฟรี",
    "ประกาศพบหมาหลง",
    "ประกาศพบแมวหลง",
    "แจ้งหมาหาย ออนไลน์",
    "แจ้งแมวหาย ออนไลน์",
    "SmilePet Find",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/post",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find/post",
    title: "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี — ปักหมุดแผนที่ 77 จังหวัด | SmilePet Find",
    description:
      "กรอกข้อมูลลงประกาศหมาหาย แมวหาย ฟรี แนบได้ 3 รูป ปักหมุด GPS และสร้างรูปโปสเตอร์พร้อม QR Code แชร์ทันที",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี — SmilePet Find",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี | SmilePet Find",
    description:
      "ลงประกาศตามหาสัตว์เลี้ยงหายฟรี 77 จังหวัด แนบได้ 3 รูป ปักหมุดแผนที่และสร้างโปสเตอร์พร้อม QR Code ทันที",
    images: ["https://smilepet.site/og-find.png"],
  },
};

const POST_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      name: "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี — SmilePet Find",
      url: "https://smilepet.site/find/post",
      description:
        "แบบฟอร์มลงประกาศตามหาหมาหาย แมวหาย และพบสัตว์พลัดหลงฟรี 77 จังหวัด พร้อมปักหมุดแผนที่ GPS และสร้างรูปโปสเตอร์แชร์ทันที",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "หน้าแรก", item: "https://smilepet.site" },
        { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
        {
          "@type": "ListItem",
          position: 3,
          name: "ลงประกาศหมาหาย ประกาศแมวหาย ฟรี",
          item: "https://smilepet.site/find/post",
        },
      ],
    },
  ],
};

export default function FindPostLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(POST_JSON_LD) }}
      />
      {children}
    </>
  );
}
