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
    default: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | รักษาสัตว์ ฉีดวัคซีน อาบน้ำ ฝากเลี้ยงแมว",
    template: "%s | คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
  },
  description:
    "รักษาสัตว์ มหาสารคาม คลินิกสมายล์เพ็ทรักษาสัตว์ ตำบลเกิ้ง บริการตรวจรักษาสุนัข-แมว ฉีดวัคซีน ป้องกันเห็บหมัด พยาธิเม็ดเลือด ตรวจเลือด รักษา FIP ขูดหินปูน อาบน้ำตัดขน ฝากเลี้ยงแมว และบริการนอกสถานที่ เปิด จ.-พฤ. 17:00-21:00 น. ส.-อา. 09:00-21:00 น.",
  keywords: [
    "รักษาสัตว์ มหาสารคาม",
    "คลินิกรักษาสัตว์ มหาสารคาม",
    "คลินิกสัตว์ มหาสารคาม",
    "คลินิกสมายล์เพ็ทรักษาสัตว์",
    "SmilePet มหาสารคาม",
    "สัตวแพทย์ มหาสารคาม",
    "ฉีดวัคซีนสุนัข แมว มหาสารคาม",
    "อาบน้ำตัดขน มหาสารคาม",
    "ฝากเลี้ยงแมว มหาสารคาม",
    "รักษา FIP มหาสารคาม",
    "ขูดหินปูนหมาแมว มหาสารคาม",
    "สัตวแพทย์นอกสถานที่ มหาสารคาม",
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
