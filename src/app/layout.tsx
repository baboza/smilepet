import type { Metadata } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { SiteAnalyticsTracker } from "@/components/analytics/SiteAnalyticsTracker";

const anuphan = Anuphan({
  variable: "--font-anuphan",
  subsets: ["latin", "thai"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://smilepet.site"),
  title: {
    default: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | ฉีดวัคซีน ป้องกันเห็บหมัด เปิดถึง 21:00 น.",
    template: "%s | คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
  },
  description:
    "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม (ต.เกิ้ง) บริการฉีดวัคซีนสุนัข-แมว เริ่มต้น 250 บ. ป้องกันเห็บหมัด-พยาธิหนอนหัวใจ (NexGard และ Revolution สำหรับแมว) ตรวจเลือด รักษาโรคทั่วไป รักษา FIP ฉีดวัคซีนถึงบ้าน อาบน้ำตัดขน และฝากเลี้ยงแมว เปิด จ.-พฤ. 17:00-21:00 น. ส.-อา. 09:00-21:00 น.",
  keywords: [
    "ฉีดวัคซีนสุนัข มหาสารคาม",
    "ฉีดวัคซีนแมว มหาสารคาม",
    "ฉีดวัคซีนหมาแมว ราคา มหาสารคาม",
    "ป้องกันเห็บหมัด สุนัข แมว มหาสารคาม",
    "ยากำจัดเห็บหมัด NexGard Revolution มหาสารคาม",
    "รักษาสัตว์ มหาสารคาม",
    "คลินิกรักษาสัตว์ มหาสารคาม",
    "คลินิกสัตว์ใกล้ฉัน เปิดถึง 3 ทุ่ม มหาสารคาม",
    "สัตวแพทย์นอกสถานที่ ฉีดวัคซีนถึงบ้าน มหาสารคาม",
    "คลินิกสมายล์เพ็ทรักษาสัตว์",
    "รักษา FIP มหาสารคาม",
    "ขูดหินปูนหมาแมว มหาสารคาม",
    "อาบน้ำตัดขน มหาสารคาม",
    "ฝากเลี้ยงแมว มหาสารคาม",
  ],
  alternates: {
    canonical: "./",
  },
  verification: {
    google: "RTkg2aNYHHVvFsUW18iATjlbxCmi-y3WQknt6sBfcmI",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    siteName: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
    title: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | SmilePet Clinic",
    description:
      "บริการตรวจรักษาสุนัข-แมว วัคซีน ตรวจเลือด อาบน้ำตัดขน ฝากเลี้ยงแมว และศูนย์แจ้งหมาหาย-แมวหาย SmilePet Find ฟรี 77 จังหวัด",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม & SmilePet Find",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | SmilePet Clinic",
    description:
      "บริการตรวจรักษาสุนัข-แมว วัคซีน ตรวจเลือด อาบน้ำตัดขน ฝากเลี้ยงแมว และศูนย์แจ้งหมาหาย-แมวหาย SmilePet Find ฟรี 77 จังหวัด",
    images: ["https://smilepet.site/og-find.png"],
  },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${anuphan.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Providers>
          <SiteAnalyticsTracker />
          {children}
        </Providers>
      </body>
    </html>
  );
}
