import type { Metadata } from "next";
import { PosterBuilderClient } from "@/components/lost-found/PosterBuilderClient";

export const metadata: Metadata = {
  title: {
    absolute: "สร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรี — ทำป้าย & ใบปลิว A4 ฉีกเบอร์",
  },
  description:
    "เว็บสร้างโปสเตอร์หมาหาย แมวหาย และสัตว์เลี้ยงหาย ฟรี 100% ไม่ต้องล็อกอิน เลือกได้ทั้งขนาดโพสต์โซเชียล 4:5 และใบปลิว A4 ติดเสาไฟพร้อมช่องฉีกเบอร์โทร 6 ช่อง + QR Code สแกนแจ้งเบาะแส ดาวน์โหลดและแชร์เข้า Facebook / LINE ได้ทันที",
  keywords: [
    "โปสเตอร์หมาหาย",
    "โปสเตอร์แมวหาย",
    "โปสเตอร์สัตว์เลี้ยงหาย",
    "สร้างโปสเตอร์หมาหาย",
    "สร้างโปสเตอร์แมวหาย",
    "สร้างโปสเตอร์สัตว์เลี้ยงหาย",
    "ทำป้ายหมาหาย",
    "ทำป้ายแมวหาย",
    "ใบปลิวหมาหาย",
    "ใบปลิวแมวหาย",
    "ป้ายหมาหาย A4 ฉีกเบอร์",
    "แบบฟอร์มประกาศหมาหาย แมวหาย ฟรี",
  ],
  alternates: {
    canonical: "https://smilepet.site/find/poster",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/find/poster",
    title: "สร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรี (A4 ฉีกเบอร์ + QR Code)",
    description:
      "ทำป้ายประกาศตามหาหมาหาย แมวหาย ฟรีใน 15 วินาที ไม่ต้องล็อกอิน เลือกธีมสีได้ 3 แบบ รองรับใบปลิว A4 ช่องฉีกเบอร์โทรและแชร์เข้า Facebook / LINE ทันที",
    images: [
      {
        url: "https://smilepet.site/poster-sample-dog.png",
        width: 1080,
        height: 1350,
        alt: "ตัวอย่างโปสเตอร์หมาหาย ฟรี — SmilePet Find",
      },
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
    title: "สร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรี | SmilePet Find",
    description:
      "ทำป้ายและใบปลิว A4 ฉีกเบอร์โทรตามหาหมาหาย แมวหาย ฟรีไม่ต้องล็อกอิน พร้อม QR Code สแกนแจ้งเบาะแส",
    images: ["https://smilepet.site/poster-sample-dog.png"],
  },
};

const POSTER_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "เครื่องมือสร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรี — SmilePet Find",
      url: "https://smilepet.site/find/poster",
      image: [
        "https://smilepet.site/poster-sample-dog.png",
        "https://smilepet.site/poster-sample-cat.png",
      ],
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      isAccessibleForFree: true,
      featureList: [
        "สร้างโปสเตอร์หมาหาย แมวหาย ฟรี 100% ไม่ต้องสมัครสมาชิกหรือล็อกอิน",
        "รองรับทั้งขนาดโซเชียล 4:5 (1080x1350px) และใบปลิว A4 ติดเสาไฟพร้อมช่องฉีกเบอร์โทร 6 ช่อง",
        "เลือกธีมสีสะดุดตาได้ 3 แบบ (แดงด่วน เหลือง-ดำ และมิ้นต์คลีน)",
        "สร้าง QR Code อัตโนมัติสำหรับสแกนดูพิกัดและแจ้งเบาะแส",
        "อัปโหลดได้สูงสุด 3 รูป และลงประกาศปักหมุดแผนที่ 77 จังหวัดในคลิกเดียว",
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
      description:
        "เครื่องมือสร้างรูปโปสเตอร์และใบปลิว A4 ฉีกเบอร์โทรสำหรับประกาศตามหาหมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรีไม่ต้องสมัครสมาชิก พร้อม QR Code สแกนแจ้งเบาะแสและปักหมุดแผนที่ 77 จังหวัด",
    },
    {
      "@type": "HowTo",
      name: "วิธีสร้างโปสเตอร์หมาหาย แมวหาย ออนไลน์ฟรีใน 4 ขั้นตอน",
      description:
        "ขั้นตอนการทำป้ายประกาศและใบปลิวตามหาสัตว์เลี้ยงหายพร้อม QR Code สำหรับแชร์โซเชียลและปริ้นท์ติดเสาไฟ",
      totalTime: "PT1M",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "เลือกประเภทประกาศ ขนาดป้าย และธีมสี",
          text: "เลือกโปสเตอร์สัตว์หายหรือพบสัตว์หลง เลือกขนาดโซเชียล 4:5 (Facebook/IG/LINE) หรือใบปลิว A4 พร้อมช่องฉีกเบอร์โทร 6 ช่อง และเลือกธีมสีที่เด่นสะดุดตา",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "อัปโหลดรูปน้องและกรอกข้อมูลสำคัญ",
          text: "เลือกรูปถ่ายที่เห็นหน้าและสีขนชัด กรอกชื่อน้อง สายพันธุ์ สีขน จังหวัด จุดที่หายล่าสุด เบอร์โทรศัพท์ และสินน้ำใจ (ถ้ามี)",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "เลือกปักหมุดลงแผนที่ 77 จังหวัดฟรี (ไม่บังคับ)",
          text: "ติ๊กเลือกลงประกาศบนแผนที่ SmilePet Find เพื่อให้คนในพื้นที่ใกล้เคียงช่วยสังเกตและสแกน QR Code ส่งเบาะแสกลับมาได้ทันที",
        },
        {
          "@type": "HowToStep",
          position: 4,
          name: "ดาวน์โหลดรูป PNG ความละเอียดสูงและแชร์ทันที",
          text: "กดสร้างโปสเตอร์เพื่อดาวน์โหลดไฟล์ PNG คมชัด หรือกดปุ่มแชร์รูปตรงเข้า LINE และกลุ่ม Facebook ชุมชนในพื้นที่ได้ทันที",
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
            text: "สามารถสร้างโปสเตอร์หมาหาย แมวหาย และสัตว์เลี้ยงหายได้ฟรี 100% ที่ smilepet.site/find/poster โดยไม่ต้องสมัครสมาชิกหรือล็อกอิน ดาวน์โหลดเป็นไฟล์ PNG คมชัดแชร์ Facebook, LINE หรือปริ้นท์ติดเสาไฟได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "ทำใบปลิวหมาหายขนาด A4 แบบมีช่องฉีกเบอร์โทรด้านล่างได้ไหม?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "ได้ครับ เพียงเลือกโหมด 'A4 ฉีกเบอร์' ระบบจะจัดหน้าสัดส่วนกระดาษ A4 (1080×1528px) พร้อมเส้นประและแถบฉีกเบอร์โทร 6 ช่องด้านล่างสำหรับสั่งพิมพ์ติดเสาไฟหรือบอร์ดชุมชนได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "อัปโหลดรูปแนวตั้งจากมือถือ รูปน้องจะโดนตัดหัวไหม?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "ไม่โดนตัดครับ ระบบออกแบบให้รองรับทั้งรูปแนวตั้งและแนวนอน โดยจัดวางรูปเต็มเฟรมพร้อมพื้นหลังเบลอด้านข้าง ทำให้เห็นหน้าตาและสีขนของน้องครบถ้วน",
          },
        },
        {
          "@type": "Question",
          name: "QR Code มุมขวาล่างของโปสเตอร์มีประโยชน์อย่างไร?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "คนที่เดินผ่านป้ายประกาศหรือเห็นรูปบนโซเชียลสามารถยกมือถือสแกน QR Code เพื่อเปิดดูพิกัดจุดที่หายล่าสุดบนแผนที่ และกดส่งรูปเบาะแสหรือโทรหาเจ้าของได้ทันที",
          },
        },
        {
          "@type": "Question",
          name: "ป้ายประกาศหมาหาย แมวหาย ควรนำไปติดที่ไหนให้เจอไวที่สุด?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "ควรติดในรัศมี 500 เมตรถึง 2 กิโลเมตรจากจุดที่หาย โดยเฉพาะปากซอย ป้อมยามหมู่บ้าน ร้านสะดวกซื้อ ตลาดนัด ร้านอาบน้ำตัดขน และคลินิกสัตวแพทย์ใกล้บ้าน รวมถึงแชร์รูปลงกลุ่ม Facebook ประจำอำเภอและจังหวัด",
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
