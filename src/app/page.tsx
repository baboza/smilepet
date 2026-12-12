"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Stethoscope,
  Phone,
  MapPin,
  Clock,
  Scissors,
  Home as HomeIcon,
  Syringe,
  HeartPulse,
  Microscope,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  BookOpen,
  MessageCircle,
  Lock,
  Sparkles,
  Heart,
  Star,
  Navigation,
  AlertCircle,
  PawPrint,
  Cat,
  Dog,
  Bird,
  Image as ImageIcon,
  Bell,
} from "lucide-react";

import { haversineDistanceKm, type LostFoundPost } from "@/lib/lostFoundUtils";

import {
  CMS_QUERY_KEYS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  fetchCmsPosts,
  fetchCmsServices,
  fetchPublicSiteConfig,
} from "@/lib/cms";

function FacebookIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
    </svg>
  );
}

const SERVICE_THEMES: Record<
  string,
  {
    bar: string;
    iconBg: string;
    badgeBg: string;
    priceColor: string;
    hoverBorder: string;
  }
> = {
  stethoscope: {
    bar: "from-mint-500 to-emerald-600",
    iconBg: "bg-mint-100 text-mint-700",
    badgeBg: "bg-mint-50 text-mint-700 border-mint-200",
    priceColor: "text-mint-700",
    hoverBorder: "hover:border-mint-300",
  },
  microscope: {
    bar: "from-teal-500 to-emerald-600",
    iconBg: "bg-teal-100 text-teal-700",
    badgeBg: "bg-teal-50 text-teal-700 border-teal-200",
    priceColor: "text-teal-700",
    hoverBorder: "hover:border-teal-300",
  },
  syringe: {
    bar: "from-emerald-400 to-green-600",
    iconBg: "bg-emerald-100 text-emerald-700",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    priceColor: "text-emerald-700",
    hoverBorder: "hover:border-emerald-300",
  },
  scissors: {
    bar: "from-cyan-500 to-teal-600",
    iconBg: "bg-cyan-100 text-cyan-700",
    badgeBg: "bg-cyan-50 text-cyan-700 border-cyan-200",
    priceColor: "text-cyan-700",
    hoverBorder: "hover:border-cyan-300",
  },
  home: {
    bar: "from-green-500 to-emerald-700",
    iconBg: "bg-green-100 text-green-700",
    badgeBg: "bg-green-50 text-green-700 border-green-200",
    priceColor: "text-green-700",
    hoverBorder: "hover:border-green-300",
  },
  heart: {
    bar: "from-emerald-500 to-teal-700",
    iconBg: "bg-emerald-100 text-emerald-700",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    priceColor: "text-emerald-700",
    hoverBorder: "hover:border-emerald-300",
  },
};

const renderServiceIcon = (icon?: string) => {
  switch (icon) {
    case "microscope":
      return <Microscope size={22} />;
    case "syringe":
      return <Syringe size={22} />;
    case "scissors":
      return <Scissors size={22} />;
    case "home":
      return <HomeIcon size={22} />;
    case "heart":
      return <HeartPulse size={22} />;
    default:
      return <Stethoscope size={22} />;
  }
};

export default function PublicHomePage() {
  const { data: site = DEFAULT_SITE_CONFIG } = useQuery({
    queryKey: CMS_QUERY_KEYS.publicSite,
    queryFn: fetchPublicSiteConfig,
    staleTime: 5 * 60 * 1000,
  });

  const { data: cmsServices = [] } = useQuery({
    queryKey: CMS_QUERY_KEYS.services,
    queryFn: fetchCmsServices,
    staleTime: 5 * 60 * 1000,
  });

  const { data: cmsPosts = [] } = useQuery({
    queryKey: CMS_QUERY_KEYS.posts,
    queryFn: fetchCmsPosts,
    staleTime: 5 * 60 * 1000,
  });

  const { data: lostFoundData } = useQuery<{ posts: LostFoundPost[] }>({
    queryKey: ["home-lost-found"],
    queryFn: async () => {
      const res = await fetch("/api/lost-found");
      if (!res.ok) return { posts: [] };
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  const [homeCoords, setHomeCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingHome, setLocatingHome] = useState(false);

  const featuredLostFound = useMemo(() => {
    const active = (lostFoundData?.posts || []).filter((p) => p.status !== "reunited");
    if (homeCoords) {
      return [...active]
        .sort((a, b) => {
          const dA =
            typeof a.lat === "number" && typeof a.lng === "number"
              ? haversineDistanceKm(homeCoords.lat, homeCoords.lng, a.lat, a.lng)
              : 99999;
          const dB =
            typeof b.lat === "number" && typeof b.lng === "number"
              ? haversineDistanceKm(homeCoords.lat, homeCoords.lng, b.lat, b.lng)
              : 99999;
          return dA - dB;
        })
        .slice(0, 4);
    }
    return active.slice(0, 4);
  }, [lostFoundData, homeCoords]);

  const handleHomeNearMe = () => {
    if (homeCoords) {
      setHomeCoords(null);
      return;
    }
    if (!navigator.geolocation) {
      alert("อุปกรณ์นี้ไม่รองรับ GPS ครับ");
      return;
    }
    setLocatingHome(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHomeCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingHome(false);
      },
      () => {
        setLocatingHome(false);
        alert("ไม่สามารถดึงพิกัด GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่งครับ");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const activeServices =
    cmsServices.filter((s) => s.active).length > 0
      ? cmsServices.filter((s) => s.active)
      : DEFAULT_SERVICES.map((s, idx) => ({ ...s, id: `default-${idx}` }));

  const publishedPosts = cmsPosts.filter((p) => p.status === "published").slice(0, 6);

  const faqItems = [
    {
      q: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม เปิดให้บริการวันและเวลาไหนบ้าง?",
      a: "เปิดให้บริการวันจันทร์ – วันพฤหัสบดี เวลา 17:00 – 21:00 น. และวันเสาร์ – วันอาทิตย์ เวลา 09:00 – 21:00 น. (หยุดวันศุกร์) เหมาะสำหรับผู้ที่เลิกงานช่วงเย็นและวันหยุดสุดสัปดาห์",
    },
    {
      q: "มีบริการฉีดวัคซีนสุนัข-แมว และป้องกันเห็บหมัด พยาธิเม็ดเลือดไหม?",
      a: "มีครบทุกโปรแกรม ทั้งวัคซีนรวม 5–6 โรค พิษสุนัขบ้า วัคซีนรวมแมว (FVRCP) ลิวคีเมีย (FeLV) รวมถึงยาเคี้ยวและยาหยดป้องกันเห็บหมัด พยาธิหนอนหัวใจ พร้อมระบบแจ้งเตือนนัดซ้ำอัตโนมัติ",
    },
    {
      q: "ไม่สะดวกพาน้องมาคลินิก มีบริการสัตวแพทย์นอกสถานที่ในมหาสารคามไหม?",
      a: "มีบริการสัตวแพทย์นอกสถานที่สำหรับฉีดวัคซีน กำจัดเห็บหมัด-พยาธิ และตรวจเบื้องต้นถึงบ้านในเขตอำเภอเมืองมหาสารคามและพื้นที่ใกล้เคียง สามารถโทรนัดคิวได้ที่ 092-620-9566",
    },
    {
      q: "คลินิกรับรักษาโรค FIP แมว ตรวจเลือด ขูดหินปูน และฝากเลี้ยงแมวไหม?",
      a: "รับครบวงจรครับ มีตรวจเลือด CBC/เคมีเลือด ชุดตรวจ FIV-FeLV-พาโว-พยาธิเม็ดเลือด รักษา FIP ด้วยยา GS-441524 ขูดหินปูนสุนัข-แมว อาบน้ำตัดขน และห้องแอร์ฝากเลี้ยงแมวแยกโซน",
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "VeterinaryCare",
        "@id": "https://smilepet.site/#clinic",
        name: site.clinicName,
        alternateName: ["SmilePet Clinic Maha Sarakham", "คลินิกสมายล์เพ็ท มหาสารคาม"],
        url: "https://smilepet.site",
        telephone: site.phone,
        priceRange: "฿฿",
        address: {
          "@type": "PostalAddress",
          streetAddress: site.address,
          addressLocality: "เมืองมหาสารคาม",
          addressRegion: "มหาสารคาม",
          postalCode: "44000",
          addressCountry: "TH",
        },
        areaServed: {
          "@type": "AdministrativeArea",
          name: "จังหวัดมหาสารคาม",
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday"],
            opens: "17:00",
            closes: "21:00",
          },
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Saturday", "Sunday"],
            opens: "09:00",
            closes: "21:00",
          },
        ],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "บริการสัตวแพทย์ คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
          itemListElement: activeServices.map((s) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: s.title,
              description: s.description,
            },
          })),
        },
        sameAs: [site.facebookUrl].filter(Boolean),
        hasMap: site.googleMapsUrl,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqItems.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Sticky Public Navbar — Crisp White + Mint Green */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-mint-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            {site.logoUrl ? (
              <img
                src={site.logoUrl}
                alt={site.clinicName}
                className="w-10 h-10 object-contain rounded-xl border border-mint-100 p-0.5 bg-white shrink-0 shadow-xs"
              />
            ) : (
              <div className="w-10 h-10 bg-gradient-to-br from-mint-500 to-emerald-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                <Stethoscope size={20} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {site.clinicName}
              </p>
              <p className="text-[11px] text-mint-600 font-semibold hidden sm:block truncate">
                SmilePet Veterinary Clinic • Maha Sarakham
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#services" className="hover:text-mint-600 transition-colors">
              บริการของเรา
            </a>
            <Link href="/find" className="hover:text-mint-600 transition-colors">
              แจ้งสัตว์หาย
            </Link>
            <Link href="/blog" className="hover:text-mint-600 transition-colors">
              บทความดูแลสัตว์
            </Link>
            <a href="#location" className="hover:text-mint-600 transition-colors">
              แผนที่ & ติดต่อ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${site.phone}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 text-white shadow-sm transition-all tabular-nums"
            >
              <Phone size={14} /> {site.phone}
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-mint-800 bg-mint-50 hover:bg-mint-100 border border-mint-200/70 transition-colors"
            >
              <Lock size={13} />
              <span>เจ้าหน้าที่</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section — Fresh Mint Green, Pure White & Clean Slate */}
      <section className="relative overflow-hidden bg-gradient-to-br from-mint-50 via-white to-emerald-50/70 border-b border-mint-100/80">
        {/* Soft Decorative Pastel Blobs */}
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-mint-300/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-12 right-0 w-96 h-96 bg-emerald-200/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-80 h-80 bg-teal-200/25 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-mint-200 text-mint-700 text-xs font-bold shadow-xs">
                <Sparkles size={14} className="text-mint-600" />
                <span>คลินิกรักษาสัตว์ครบวงจร จังหวัดมหาสารคาม</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.18] text-slate-900">
                <span className="bg-gradient-to-r from-mint-700 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                  {site.heroTitle}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                {site.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={`tel:${site.phone}`}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 text-white font-bold text-sm shadow-md shadow-mint-600/20 transition-all"
                >
                  <Phone size={16} /> โทรนัดหมาย {site.phone}
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-md shadow-slate-900/15 transition-all"
                >
                  <FacebookIcon size={16} /> แชตเพจ Facebook
                </a>
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-mint-200 hover:border-mint-400 hover:bg-mint-50/50 text-slate-800 font-bold text-sm shadow-xs transition-all"
                >
                  <MapPin size={16} className="text-mint-600" /> นำทาง Google Maps
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-700 font-semibold">
                <span className="inline-flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-lg border border-mint-100">
                  <Clock size={14} className="text-mint-600" /> {site.openingHours}
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-lg border border-mint-100">
                  <MapPin size={14} className="text-emerald-600" /> {site.address}
                </span>
              </div>
            </div>

            {/* Right Showcase Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-mint-100 shadow-2xl shadow-mint-900/10 overflow-hidden">
                <div className="relative h-56 w-full overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1000&q=80"
                    alt="สุนัขและแมวสุขภาพดี คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
                  <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 text-mint-700 text-xs font-bold shadow-sm">
                    <Star size={13} className="fill-mint-500 text-mint-500" /> ดูแลด้วยหัวใจ
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-base font-bold">พร้อมดูแลน้องหมา น้องแมว ทุกวัน</p>
                    <p className="text-xs text-mint-200">
                      สัตวแพทย์ประจำคลินิก • อบอุ่น เป็นกันเอง
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-mint-50 border border-mint-100">
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        <Stethoscope size={15} className="text-mint-600 shrink-0" /> OPD &amp; ผ่าตัด
                      </p>
                      <p className="text-mint-700 mt-0.5">ตรวจรักษา &amp; ทำหมัน</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-teal-50 border border-teal-100">
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        <Microscope size={15} className="text-teal-600 shrink-0" /> ตรวจเลือด &amp; แล็บ
                      </p>
                      <p className="text-teal-700 mt-0.5">ค่าเลือด &amp; คัดกรองโรค</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        <Scissors size={15} className="text-emerald-600 shrink-0" /> อาบน้ำตัดขน
                      </p>
                      <p className="text-emerald-700 mt-0.5">สปาอ่อนโยน สะอาด</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-green-50 border border-green-100">
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        <HomeIcon size={15} className="text-green-600 shrink-0" /> ฝากเลี้ยงแมว
                      </p>
                      <p className="text-green-700 mt-0.5">ห้องแอร์แยกโซน</p>
                    </div>
                  </div>

                  {site.lineOaUrl && (
                    <a
                      href={site.lineOaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-sm shadow-sm transition-colors"
                    >
                      <MessageCircle size={17} /> แอดไลน์คลินิก (LINE OA)
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SmilePet Find — Prominent Top Community Section (77 Provinces Free) */}
      <section className="py-10 sm:py-12 bg-gradient-to-b from-white via-rose-50/20 to-mint-50/30 border-b border-mint-100/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="relative overflow-hidden bg-white rounded-3xl border border-mint-200/90 shadow-sm p-5 sm:p-8">
            <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-mint-100/50 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-rose-100/40 blur-2xl pointer-events-none" />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold">
                    <PawPrint size={13} /> SmilePet Find • บริการชุมชนฟรี 77 จังหวัด
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-mint-50 border border-mint-200 text-mint-700 text-[11px] font-bold">
                    ปักหมุด GPS + โหลด Poster ฟรี
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                  SmilePet Find — แจ้งหมา-แมวหาย &amp; พบสัตว์หลงทาง 77 จังหวัด
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  ลงประกาศตามหาน้องฟรีทั่วประเทศ สร้างรูป Poster แชร์เข้ากลุ่ม Facebook / LINE ได้ทันที พร้อมระบบแจ้งเบาะแสและจับคู่สัตว์ใกล้เคียงอัตโนมัติ
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <Link
                  href="/find/post"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-700 hover:to-rose-600 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-all"
                >
                  <AlertCircle size={15} /> แจ้งสัตว์หาย / พบหลง
                </Link>
                <button
                  type="button"
                  onClick={handleHomeNearMe}
                  disabled={locatingHome}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                    homeCoords
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-mint-700 border-mint-200 hover:bg-mint-50"
                  }`}
                >
                  <Navigation size={15} />
                  {locatingHome ? "กำลังหา..." : homeCoords ? "เรียงตามใกล้ฉันอยู่" : "สัตว์หายใกล้ฉัน"}
                </button>
                <Link
                  href="/find"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-mint-50 hover:bg-mint-100 text-mint-800 border border-mint-200 font-bold text-xs sm:text-sm transition-all"
                >
                  ดูทั้งหมด <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            {featuredLostFound.length > 0 ? (
              <div className="relative mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredLostFound.map((p) => {
                  const dist =
                    homeCoords && typeof p.lat === "number" && typeof p.lng === "number"
                      ? haversineDistanceKm(homeCoords.lat, homeCoords.lng, p.lat, p.lng)
                      : null;
                  return (
                    <Link
                      key={p.id}
                      href={`/find/${p.id}`}
                      className="group bg-slate-50/60 hover:bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:shadow-md hover:border-mint-300 transition-all flex flex-col"
                    >
                      <div className="relative h-44 bg-slate-100 overflow-hidden">
                        {p.imageUrl ? (
                          <>
                            <img
                              src={p.imageUrl}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 opacity-40"
                            />
                            <img
                              src={p.imageUrl}
                              alt={p.petName || p.species}
                              className="relative w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                            />
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-mint-600 bg-mint-50">
                            {p.species === "แมว" ? (
                              <Cat size={32} />
                            ) : p.species === "นก" ? (
                              <Bird size={32} />
                            ) : (
                              <Dog size={32} />
                            )}
                          </div>
                        )}
                        <span
                          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-xs ${
                            p.type === "lost" ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"
                          }`}
                        >
                          {p.type === "lost" ? (
                            <>
                              <AlertCircle size={10} /> สัตว์หาย
                            </>
                          ) : (
                            <>
                              <PawPrint size={10} /> พบหลง
                            </>
                          )}
                        </span>
                        {dist !== null && (
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/95 text-mint-800 shadow-xs">
                            {dist.toFixed(1)} กม.
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {p.petName || `พบ${p.species}พลัดหลง`} ({p.species})
                        </h3>
                        <p className="text-xs font-semibold text-mint-700 truncate flex items-center gap-1">
                          <MapPin size={12} className="shrink-0" />
                          จ.{p.province || "มหาสารคาม"} • {p.location}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums flex items-center gap-1">
                          <Phone size={11} /> {p.contactPhone}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="relative mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-center gap-2.5 bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <span className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <MapPin size={16} />
                  </span>
                  <div>
                    <p className="font-bold text-slate-800">ปักหมุดแผนที่ &amp; ค้นหาใกล้ฉัน</p>
                    <p className="text-[11px] text-slate-500">ครอบคลุม 77 จังหวัดทั่วประเทศไทย</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <span className="w-8 h-8 rounded-xl bg-mint-100 text-mint-700 flex items-center justify-center shrink-0">
                    <ImageIcon size={16} />
                  </span>
                  <div>
                    <p className="font-bold text-slate-800">สร้างรูป Poster แชร์ทันที</p>
                    <p className="text-[11px] text-slate-500">พร้อมเบอร์ติดต่อส่งเข้า Facebook / LINE</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Bell size={16} />
                  </span>
                  <div>
                    <p className="font-bold text-slate-800">แจ้งเบาะแส &amp; จับคู่อัตโนมัติ</p>
                    <p className="text-[11px] text-slate-500">ช่วยส่งข่าวถึงเจ้าของได้ไวขึ้น</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mint & Emerald Trust Strip */}
      <section className="bg-gradient-to-r from-mint-900 via-emerald-800 to-teal-800 text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-mint-400/20 text-mint-200 flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">สัตวแพทย์ดูแลใกล้ชิด</p>
              <p className="text-xs text-mint-100/80">วินิจฉัยแม่นยำ ใส่ใจทุกเคส</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-mint-400/20 text-mint-200 flex items-center justify-center shrink-0">
              <Microscope size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">ตรวจเลือด & ผลแล็บแม่นยำ</p>
              <p className="text-xs text-mint-100/80">เก็บผลแล็บดิจิทัลย้อนหลังได้</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-mint-400/20 text-mint-200 flex items-center justify-center shrink-0">
              <Heart size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">สะอาด ปลอดภัย อ่อนโยน</p>
              <p className="text-xs text-mint-100/80">แยกโซนน้องหมา-น้องแมว</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-mint-400/20 text-mint-200 flex items-center justify-center shrink-0">
              <Clock size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">เปิดบริการ จ.–พฤ. & ส.–อา.</p>
              <p className="text-xs text-mint-100/80">จ.–พฤ. 17:00–21:00 • ส.–อา. 09:00–21:00</p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-16 sm:py-20 bg-gradient-to-b from-slate-50 to-white border-b border-mint-100/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <span className="inline-block px-3 py-1 rounded-full bg-mint-100 text-mint-700 text-xs font-bold uppercase tracking-wider">
              Our Services
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
              บริการทั้งหมดของคลินิกสมายล์เพ็ท
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              ดูแลสุขภาพสัตว์เลี้ยงอย่างครบวงจร ตั้งแต่การป้องกันโรค การตรวจรักษา ไปจนถึงการอาบน้ำและฝากเลี้ยง
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeServices.map((srv) => {
              const theme = SERVICE_THEMES[srv.icon || "stethoscope"] || SERVICE_THEMES.stethoscope;
              return (
                <div
                  key={srv.id}
                  className={`bg-white rounded-2xl border border-slate-200/80 ${theme.hoverBorder} overflow-hidden hover:shadow-lg hover:shadow-mint-900/5 hover:-translate-y-0.5 transition-all flex flex-col justify-between`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.bar}`} />

                  {srv.imageUrl && (
                    <img
                      src={srv.imageUrl}
                      alt={srv.title}
                      className="w-full h-44 object-cover border-b border-slate-100"
                    />
                  )}

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center ${theme.iconBg}`}
                        >
                          {renderServiceIcon(srv.icon)}
                        </div>
                        {srv.badge && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${theme.badgeBg}`}
                          >
                            {srv.badge}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{srv.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {srv.description}
                      </p>
                    </div>

                    {srv.priceText && (
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-medium">อัตราค่าบริการ</span>
                        <span className={`font-extrabold text-sm ${theme.priceColor}`}>
                          {srv.priceText}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SEO Articles / Blog Section */}
      <section id="articles" className="py-16 sm:py-20 bg-white border-b border-mint-100/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-mint-50 text-mint-700 border border-mint-200 text-xs font-bold uppercase tracking-wider">
                Pet Care Knowledge & News
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                บทความดูแลสัตว์เลี้ยง & ข่าวสารคลินิก
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-mint-700 hover:text-mint-800"
            >
              อ่านบทความทั้งหมด <ArrowRight size={16} />
            </Link>
          </div>

          {publishedPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:shadow-lg hover:border-mint-300 transition-all flex flex-col"
                >
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-44 object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-36 bg-gradient-to-br from-mint-100 via-mint-50 to-emerald-50 flex items-center justify-center text-mint-600">
                      <BookOpen size={34} />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-mint-50 text-mint-700 border border-mint-200">
                        {post.category}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-mint-700 transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-mint-700 pt-2">
                      อ่านต่อ <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-gradient-to-r from-mint-50 via-white to-emerald-50/70 rounded-3xl border border-mint-100 p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white text-mint-600 flex items-center justify-center mx-auto shadow-xs border border-mint-100">
                <BookOpen size={24} />
              </div>
              <p className="text-sm font-bold text-slate-900">
                ติดตามบทความความรู้การดูแลสุนัข-แมว และโปรโมชั่นล่าสุดได้เร็วๆ นี้
              </p>
              <p className="text-xs text-slate-500">
                ผู้ดูแลระบบสามารถเพิ่มบทความ SEO ได้จากเมนู &ldquo;จัดการเว็บไซต์ &amp; SEO&rdquo; ในระบบหลังบ้าน
              </p>
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section for Local Users & AI Search */}
      <section className="py-14 sm:py-16 bg-mint-50/40 border-b border-mint-100/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block px-3 py-1 rounded-full bg-mint-100 text-mint-700 text-xs font-bold uppercase tracking-wider">
              FAQ
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
              คำถามที่พบบ่อย (รักษาสัตว์ มหาสารคาม)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqItems.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-mint-100 p-5 shadow-xs space-y-2"
              >
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Location, Google Maps & Facebook Section */}
      <section
        id="location"
        className="py-16 sm:py-20 bg-gradient-to-b from-mint-50/50 via-slate-50 to-emerald-50/40"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Contact & Social Card */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-mint-100 shadow-lg shadow-mint-900/5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-mint-100 text-mint-700 text-xs font-bold uppercase tracking-wider">
                  Location & Contact
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  ติดต่อคลินิก & แผนที่การเดินทาง
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  สอบถามคิวตรวจ ปรึกษาอาการเบื้องต้น หรือจองคิวอาบน้ำและฝากเลี้ยงแมวได้ทุกช่องทาง
                </p>

                <div className="space-y-3.5 pt-2 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-mint-50 text-mint-600 flex items-center justify-center shrink-0">
                      <MapPin size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                        ที่อยู่คลินิก
                      </p>
                      <p className="text-slate-600 text-xs sm:text-sm mt-0.5">{site.address}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                      <Clock size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                        เวลาทำการ
                      </p>
                      <p className="text-slate-600 text-xs sm:text-sm mt-0.5">{site.openingHours}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Phone size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                        โทรศัพท์
                      </p>
                      <a
                        href={`tel:${site.phone}`}
                        className="text-mint-700 font-extrabold text-base hover:underline tabular-nums"
                      >
                        {site.phone}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-slate-100">
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 text-white font-bold text-sm shadow-sm transition-all"
                >
                  <MapPin size={16} /> เปิดนำทางใน Google Maps <ExternalLink size={14} />
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-sm transition-all"
                >
                  <FacebookIcon size={16} /> ติดตามเพจ Facebook SmilePet มหาสารคาม
                </a>
              </div>
            </div>

            {/* Embedded Google Map */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-mint-100 overflow-hidden min-h-[380px] shadow-lg shadow-mint-900/5">
              <iframe
                title="แผนที่คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม"
                src="https://maps.google.com/maps?q=%E0%B8%84%E0%B8%A5%E0%B8%B4%E0%B8%99%E0%B8%B4%E0%B8%81%E0%B8%AA%E0%B8%A1%E0%B8%B2%E0%B8%A2%E0%B8%A5%E0%B9%8C%E0%B9%80%E0%B8%9E%E0%B9%87%E0%B8%97%E0%B8%A3%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B2%E0%B8%AA%E0%B8%B1%E0%B8%95%E0%B8%A7%E0%B9%8C+%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%AA%E0%B8%B2%E0%B8%A3%E0%B8%84%E0%B8%B2%E0%B8%A1&t=&z=15&ie=UTF8&iwloc=&output=embed"
                className="w-full h-full min-h-[380px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Dark Slate Footer */}
      <footer className="bg-slate-900 text-slate-300 py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <p className="text-white font-bold text-sm">{site.clinicName}</p>
            <p className="mt-1 text-slate-400">{site.address}</p>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={site.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-mint-300 transition-colors"
            >
              Facebook
            </a>
            <a
              href={site.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-mint-300 transition-colors"
            >
              Google Maps
            </a>
            <Link href="/find" className="hover:text-mint-300 transition-colors">
              แจ้งสัตว์หาย
            </Link>
            <Link href="/blog" className="hover:text-mint-300 transition-colors">
              บทความ
            </Link>
            <Link href="/dashboard" className="hover:text-mint-300 transition-colors">
              ระบบหลังบ้าน
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
