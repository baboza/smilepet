import type { Metadata } from "next";
import { PosterBuilderClient } from "@/components/lost-found/PosterBuilderClient";

export const metadata: Metadata = {
  title: {
    absolute: "สร้างโปสเตอร์แมวหาย ฟรี — ทำป้าย & ใบปลิวแมวหาย A4 ฉีกเบอร์โทร",
  },
  description:
    "เว็บสร้างโปสเตอร์แมวหาย และใบปลิวตามหาแมวหาย ฟรี 100% ไม่ต้องล็อกอิน รองรับรูปแมวแนวตั้งไม่ตัดหน้า เลือกได้ทั้งขนาดโพสต์โซเชียล 4:5 และใบปลิว A4 ช่องฉีกเบอร์โทร 6 ช่อง พร้อม QR Code สแกนแจ้งเบาะแสและปักหมุดแผนที่ 77 จังหวัด",
  keywords: [
    "โปสเตอร์แมวหาย",
    "สร้างโปสเตอร์แมวหาย",
    "ทำป้ายแมวหาย",
    "ใบปลิวแมวหาย",
    "ป้ายประกาศแมวหาย ฟรี",
    "ทำโปสเตอร์แมวหาย A4 ฉีกเบอร์",
    "แบบฟอร์มประกาศแมวหาย",
    "SmilePet Find",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/poster/cat",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find/poster/cat",
    title: "สร้างโปสเตอร์แมวหาย ฟรี — ทำป้าย & ใบปลิวแมวหาย A4 ฉีกเบอร์ | SmilePet Find",
    description:
      "ทำโปสเตอร์และใบปลิวตามหาแมวหายฟรีใน 15 วินาที ไม่ต้องล็อกอิน พร้อม QR Code สแกนแจ้งเบาะแสและช่องฉีกเบอร์โทร A4",
    images: [
      {
        url: "https://smilepet.site/poster-sample-cat.png",
        width: 1080,
        height: 1350,
        alt: "ตัวอย่างโปสเตอร์แมวหาย ฟรี — SmilePet Find",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "สร้างโปสเตอร์แมวหาย ฟรี — ใบปลิวแมวหาย A4 ฉีกเบอร์ | SmilePet Find",
    description:
      "สร้างโปสเตอร์แมวหายฟรี ไม่ต้องล็อกอิน พร้อม QR Code สแกนแจ้งเบาะแสและแชร์เข้า Facebook / LINE ทันที",
    images: ["https://smilepet.site/poster-sample-cat.png"],
  },
};

const CAT_POSTER_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "เครื่องมือสร้างโปสเตอร์แมวหาย ฟรี — SmilePet Find",
      url: "https://smilepet.site/find/poster/cat",
      image: "https://smilepet.site/poster-sample-cat.png",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      isAccessibleForFree: true,
      featureList: [
        "สร้างโปสเตอร์แมวหาย ฟรี 100% ไม่ต้องสมัครสมาชิกหรือล็อกอิน",
        "รองรับขนาดโซเชียล 4:5 (Facebook/LINE/IG) และใบปลิวแมวหาย A4 ช่องฉีกเบอร์โทร 6 ช่อง",
        "รองรับรูปแมวแนวตั้งไม่ตัดหน้า ใส่รูปได้สูงสุด 3 มุม",
        "สร้าง QR Code อัตโนมัติสแกนดูพิกัดและส่งเบาะแสทันที",
      ],
      publisher: {
        "@type": "VeterinaryCare",
        name: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
        url: "https://smilepet.site",
      },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "THB",
      },
    },
    {
      "@type": "HowTo",
      name: "วิธีสร้างโปสเตอร์แมวหายและใบปลิวตามหาแมวหายให้เจอไว",
      totalTime: "PT1M",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "เลือกรูปน้องแมวที่เห็นหน้าและลายขนชัดเจน",
          text: "อัปโหลดรูปแมวได้สูงสุด 3 รูป โดยตั้งรูปที่เห็นหน้าและสีขน/ปลอกคอชัดที่สุดเป็นรูปหลักบนโปสเตอร์",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "ระบุลักษณะเด่นและคำเตือนห้ามไล่จับ",
          text: "กรอกชื่อแมว สายพันธุ์ สีขน จุดที่หายล่าสุด และแนะนำเขียนเพิ่มเติมว่า 'น้องขี้ตกใจ ห้ามไล่จับ ให้ถ่ายรูปแล้วโทรแจ้งทันที'",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "เลือกโหมดโซเชียล 4:5 หรือใบปลิว A4 ฉีกเบอร์โทร",
          text: "โหลดแบบ 4:5 แชร์เข้ากลุ่ม Facebook/LINE หมู่บ้าน และโหลดแบบ A4 ฉีกเบอร์ปริ้นท์ติดรอบบ้านในรัศมี 50–100 เมตรที่แมวมักหลบซ่อนตัว",
        },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "สร้างโปสเตอร์แมวหายฟรีได้ที่ไหน?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "สามารถสร้างโปสเตอร์แมวหายและใบปลิวแมวหายขนาด A4 มีช่องฉีกเบอร์โทรได้ฟรี 100% ที่ smilepet.site/find/poster/cat โดยไม่ต้องสมัครสมาชิกหรือล็อกอิน พร้อม QR Code สแกนแจ้งเบาะแสทันที",
          },
        },
        {
          "@type": "Question",
          name: "ป้ายประกาศแมวหายควรนำไปติดบริเวณไหนให้เจอไวที่สุด?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "แมวบ้านที่หลุดออกมามักหลบซ่อนตัวในรัศมี 50–100 เมตรจากจุดที่หาย ควรปริ้นท์ใบปลิวแมวหาย A4 ติดตามเสาไฟ ปากซอย บ้านเพื่อนบ้าน ร้านค้าใกล้เคียง ป้อมยาม และคลินิกสัตวแพทย์ใกล้บ้าน รวมถึงแชร์โปสเตอร์ลงกลุ่มชุมชนใน Facebook",
          },
        },
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "หน้าแรก", item: "https://smilepet.site" },
        { "@type": "ListItem", position: 2, name: "SmilePet Find", item: "https://smilepet.site/find" },
        { "@type": "ListItem", position: 3, name: "สร้างโปสเตอร์สัตว์หาย", item: "https://smilepet.site/find/poster" },
        {
          "@type": "ListItem",
          position: 4,
          name: "สร้างโปสเตอร์แมวหาย ฟรี",
          item: "https://smilepet.site/find/poster/cat",
        },
      ],
    },
  ],
};

export default function LostCatPosterPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(CAT_POSTER_JSON_LD) }}
      />
      <PosterBuilderClient defaultSpecies="แมว" mode="cat" />
    </>
  );
}
