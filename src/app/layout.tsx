import type { Metadata } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";

const anuphan = Anuphan({
  variable: "--font-anuphan",
  subsets: ["latin", "thai"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://smilepet.site"),
  title: {
    default: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | SmilePet Clinic",
    template: "%s | คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
  },
  description:
    "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม บริการตรวจรักษาสุนัข-แมว วัคซีน ป้องกันเห็บหมัด ตรวจเลือด ผ่าตัดทำหมัน อาบน้ำตัดขน และฝากเลี้ยงแมวครบวงจร",
  keywords: [
    "คลินิกรักษาสัตว์ มหาสารคาม",
    "คลินิกสมายล์เพ็ทรักษาสัตว์",
    "SmilePet มหาสารคาม",
    "สัตวแพทย์ มหาสารคาม",
    "อาบน้ำตัดขน มหาสารคาม",
    "ฝากเลี้ยงแมว มหาสารคาม",
    "ฉีดวัคซีนสุนัข แมว มหาสารคาม",
  ],
  openGraph: {
    type: "website",
    locale: "th_TH",
    siteName: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
    title: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม | SmilePet Clinic",
    description:
      "บริการตรวจรักษาสุนัข-แมว วัคซีน ตรวจเลือด อาบน้ำตัดขน และฝากเลี้ยงแมวครบวงจรในจังหวัดมหาสารคาม",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${anuphan.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
