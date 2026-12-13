import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "บทความดูแลสัตว์เลี้ยง สุนัขและแมว โดยสัตวแพทย์",
  description:
    "รวมบทความความรู้ดูแลสุขภาพสุนัขและแมว โดยสัตวแพทย์ คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม — วัคซีน โรคติดเชื้อ FIP เอดส์แมว ลิวคีเมีย ขูดหินปูน ตรวจสุขภาพ และป้องกันปรสิต",
  alternates: {
    canonical: "https://smilepet.site/blog",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: "https://smilepet.site/blog",
    title: "บทความดูแลสัตว์เลี้ยง สุนัขและแมว | คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
    description:
      "คลังความรู้ดูแลสุนัขและแมวโดยสัตวแพทย์ ครอบคลุมวัคซีน โรคสำคัญ การตรวจเลือด และการดูแลสัตว์เลี้ยงประจำวัน",
    images: [
      {
        url: "https://smilepet.site/og-find.png",
        width: 1200,
        height: 630,
        alt: "บทความดูแลสัตว์เลี้ยง — คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
      },
    ],
  },
};

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
