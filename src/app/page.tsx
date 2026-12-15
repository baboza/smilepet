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
  Navigation,
  AlertCircle,
  PawPrint,
  Cat,
  Dog,
  Bird,
  Image as ImageIcon,
  Bell,
} from "lucide-react";

import { getPetFallbackLabel, haversineDistanceKm, type LostFoundPost } from "@/lib/lostFoundUtils";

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

      {/* IG-Clean Sticky Navbar (Matching /find) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            {site.logoUrl ? (
              <img
                src={site.logoUrl}
                alt={site.clinicName}
                className="w-8 h-8 object-contain rounded-xl border border-slate-200 p-0.5 bg-white shrink-0"
              />
            ) : (
              <div className="w-8 h-8 bg-mint-600 text-white rounded-xl flex items-center justify-center shrink-0">
                <Stethoscope size={16} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                SmilePet
              </p>
              <p className="text-[10px] text-slate-500 font-medium hidden sm:block truncate">
                {site.clinicName}
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link href="/find" className="text-slate-900 hover:text-mint-600 transition-colors">
              แจ้งสัตว์หาย
            </Link>
            <a href="#services" className="hover:text-slate-900 transition-colors">
              บริการของเรา
            </a>
            <Link href="/blog" className="hover:text-slate-900 transition-colors">
              บทความ
            </Link>
            <a href="#location" className="hover:text-slate-900 transition-colors">
              แผนที่ &amp; ติดต่อ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${site.phone}`}
              title={`โทร ${site.phone}`}
              className="w-9 h-9 sm:w-auto sm:px-3.5 sm:py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors tabular-nums"
            >
              <Phone size={14} />
              <span className="hidden sm:inline">{site.phone}</span>
            </a>
            <Link
              href="/find"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-colors"
            >
              <PawPrint size={13} />
              <span>แจ้งสัตว์หาย</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Clean Minimal Hero Section */}
      <section className="bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-50 border border-mint-200/70 text-mint-800 text-xs font-bold">
                <Sparkles size={13} className="text-mint-600" />
                <span>คลินิกรักษาสัตว์ครบวงจร จังหวัดมหาสารคาม</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.18] text-slate-900">
                {site.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                {site.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={`tel:${site.phone}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-mint-600 hover:bg-mint-700 text-white font-bold text-sm transition-colors"
                >
                  <Phone size={15} /> โทรนัดหมาย {site.phone}
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-sm transition-colors"
                >
                  <FacebookIcon size={15} /> แชต Facebook
                </a>
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors"
                >
                  <MapPin size={15} className="text-mint-600" /> แผนที่
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-500 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={13} className="text-mint-600" /> {site.openingHours}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} className="text-mint-600" /> {site.address}
                </span>
              </div>
            </div>

            {/* Clean Photo-First Showcase Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="relative h-56 w-full overflow-hidden bg-slate-100">
                  <img
                    src="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1000&q=80"
                    alt="สุนัขและแมวสุขภาพดี คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Stethoscope size={14} className="text-mint-600 shrink-0" /> OPD &amp; ผ่าตัด
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">ตรวจรักษา &amp; ทำหมัน</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Microscope size={14} className="text-mint-600 shrink-0" /> ตรวจเลือด &amp; แล็บ
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">ค่าเลือด &amp; คัดกรองโรค</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Scissors size={14} className="text-mint-600 shrink-0" /> อาบน้ำตัดขน
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">สปาอ่อนโยน สะอาด</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <HomeIcon size={14} className="text-mint-600 shrink-0" /> ฝากเลี้ยงแมว
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">ห้องแอร์แยกโซน</p>
                    </div>
                  </div>

                  {site.lineOaUrl && (
                    <a
                      href={site.lineOaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-xs transition-colors"
                    >
                      <MessageCircle size={15} /> แอดไลน์คลินิก (LINE OA)
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SmilePet Find — IG-Clean Community Section (Matches /find 100%) */}
      <section className="py-10 sm:py-12 bg-[#FAFAFA] border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-mint-700">
                <PawPrint size={14} /> SmilePet Find • ฟรี 77 จังหวัดทั่วไทย
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                แจ้งหมา-แมวหาย &amp; พบสัตว์หลงทาง
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                ลงประกาศฟรี ปักหมุดแผนที่ สร้างรูป Poster แชร์เข้า Facebook / LINE และแจ้งเบาะแสได้ทันที
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/find/post"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors"
              >
                <AlertCircle size={14} /> ลงประกาศฟรี
              </Link>
              <Link
                href="/find/poster"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-mint-50 hover:bg-mint-100 text-mint-800 border border-mint-200 font-bold text-xs transition-colors"
              >
                <ImageIcon size={14} /> สร้างโปสเตอร์ฟรี
              </Link>
              <button
                type="button"
                onClick={handleHomeNearMe}
                disabled={locatingHome}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  homeCoords
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Navigation size={14} />
                {locatingHome ? "กำลังหา..." : homeCoords ? "ใกล้ฉันอยู่" : "ใกล้ฉัน"}
              </button>
              <Link
                href="/find"
                className="inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-xs transition-colors"
              >
                ดูทั้งหมด <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {featuredLostFound.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredLostFound.map((p) => {
                const dist =
                  homeCoords && typeof p.lat === "number" && typeof p.lng === "number"
                    ? haversineDistanceKm(homeCoords.lat, homeCoords.lng, p.lat, p.lng)
                    : null;
                return (
                  <Link
                    key={p.id}
                    href={`/find/${p.id}`}
                    className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
                  >
                    {/* IG Post Header */}
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            p.type === "lost" ? "bg-rose-500" : "bg-sky-500"
                          }`}
                        />
                        <h3 className="text-xs font-bold text-slate-900 truncate">
                          {p.petName || getPetFallbackLabel(p.type, p.species)}
                        </h3>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          p.type === "lost"
                            ? "bg-rose-50 text-rose-600 border border-rose-200/70"
                            : "bg-sky-50 text-sky-700 border border-sky-200/70"
                        }`}
                      >
                        {p.type === "lost" ? "หาย" : "ตามหาเจ้าของ"}
                      </span>
                    </div>

                    {/* Clean Photo */}
                    <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden border-y border-slate-100">
                      {p.imageUrl ? (
                        <>
                          <img
                            src={p.imageUrl}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 opacity-35"
                          />
                          <img
                            src={p.imageUrl}
                            alt={p.petName || p.species}
                            loading="lazy"
                            className="relative w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          {p.species === "แมว" ? (
                            <Cat size={32} />
                          ) : p.species === "นก" ? (
                            <Bird size={32} />
                          ) : (
                            <Dog size={32} />
                          )}
                        </div>
                      )}
                    </div>

                    {/* Clean Caption */}
                    <div className="p-3 space-y-1 text-xs">
                      <p className="font-semibold text-slate-800 truncate flex items-center gap-1">
                        <MapPin size={12} className="text-mint-600 shrink-0" />
                        <span className="truncate">
                          จ.{p.province || "มหาสารคาม"} • {p.location}
                        </span>
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone size={11} /> {p.contactPhone}
                        </span>
                        {dist !== null && (
                          <span className="font-bold text-mint-700">{dist.toFixed(1)} กม.</span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="flex items-center gap-3 bg-white rounded-2xl p-4 border border-slate-200/80">
                <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                  <MapPin size={16} />
                </span>
                <div>
                  <p className="font-bold text-slate-900">ปักหมุดแผนที่ &amp; ใกล้ฉัน</p>
                  <p className="text-[11px] text-slate-500">ครอบคลุม 77 จังหวัดทั่วไทย</p>
                </div>
              </div>
              <Link
                href="/find/poster"
                className="flex items-center gap-3 bg-white hover:bg-mint-50/40 rounded-2xl p-4 border border-slate-200/80 hover:border-mint-300 transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-mint-50 text-mint-700 flex items-center justify-center shrink-0">
                  <ImageIcon size={16} />
                </span>
                <div>
                  <p className="font-bold text-slate-900">สร้างรูป Poster แชร์ทันที</p>
                  <p className="text-[11px] text-slate-500">ฟรี ไม่ต้องล็อกอิน ส่งเข้า FB / LINE</p>
                </div>
              </Link>
              <div className="flex items-center gap-3 bg-white rounded-2xl p-4 border border-slate-200/80">
                <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                  <Bell size={16} />
                </span>
                <div>
                  <p className="font-bold text-slate-900">แจ้งเบาะแส &amp; จับคู่อัตโนมัติ</p>
                  <p className="text-[11px] text-slate-500">ช่วยส่งข่าวถึงเจ้าของได้ไวขึ้น</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Clean Minimal Trust Strip (Replaces heavy dark forest bar) */}
      <section className="bg-white border-b border-slate-200/70 py-7">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-50 text-mint-700 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-slate-900">สัตวแพทย์ดูแลใกล้ชิด</p>
              <p className="text-[11px] text-slate-500">วินิจฉัยแม่นยำ ใส่ใจทุกเคส</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-50 text-mint-700 flex items-center justify-center shrink-0">
              <Microscope size={20} />
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-slate-900">ตรวจเลือด &amp; ผลแล็บ</p>
              <p className="text-[11px] text-slate-500">เก็บผลแล็บดิจิทัลย้อนหลังได้</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-50 text-mint-700 flex items-center justify-center shrink-0">
              <Heart size={20} />
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-slate-900">สะอาด ปลอดภัย อ่อนโยน</p>
              <p className="text-[11px] text-slate-500">แยกโซนน้องหมา-น้องแมว</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-50 text-mint-700 flex items-center justify-center shrink-0">
              <Clock size={20} />
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-slate-900">เปิด จ.–พฤ. &amp; ส.–อา.</p>
              <p className="text-[11px] text-slate-500">17:00–21:00 • ส.–อา. 09:00–21:00</p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section — Clean 1px Hairline Cards */}
      <section id="services" className="py-12 sm:py-16 bg-[#FAFAFA] border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-mint-700">Our Services</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              บริการทั้งหมดของคลินิกสมายล์เพ็ท
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              ดูแลสุขภาพสัตว์เลี้ยงอย่างครบวงจร ตั้งแต่การป้องกันโรค การตรวจรักษา ไปจนถึงการอาบน้ำและฝากเลี้ยง
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {activeServices.map((srv) => (
              <div
                key={srv.id}
                className="bg-white rounded-2xl border border-slate-200/80 hover:border-slate-300 overflow-hidden transition-colors flex flex-col justify-between"
              >
                {srv.imageUrl && (
                  <img
                    src={srv.imageUrl}
                    alt={srv.title}
                    loading="lazy"
                    className="w-full h-44 object-cover border-b border-slate-100"
                  />
                )}

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-mint-700 flex items-center justify-center">
                        {renderServiceIcon(srv.icon)}
                      </div>
                      {srv.badge && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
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
                      <span className="font-extrabold text-sm text-slate-900">{srv.priceText}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SEO Articles / Blog Section */}
      <section id="articles" className="py-12 sm:py-16 bg-white border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-mint-700">
                Pet Care Knowledge
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                บทความดูแลสัตว์เลี้ยง &amp; ข่าวสารคลินิก
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-800 hover:text-mint-700"
            >
              อ่านบทความทั้งหมด <ArrowRight size={15} />
            </Link>
          </div>

          {publishedPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishedPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
                >
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-300 border-b border-slate-100"
                    />
                  ) : (
                    <div className="w-full h-36 bg-slate-50 flex items-center justify-center text-slate-400 border-b border-slate-100">
                      <BookOpen size={30} />
                    </div>
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-mint-700">{post.category}</span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-mint-700 transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 pt-1">
                      อ่านต่อ <ArrowRight size={12} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-8 text-center space-y-2">
              <BookOpen size={24} className="mx-auto text-slate-400" />
              <p className="text-sm font-bold text-slate-900">
                ติดตามบทความความรู้การดูแลสุนัข-แมว และโปรโมชั่นล่าสุดได้เร็วๆ นี้
              </p>
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-12 sm:py-14 bg-[#FAFAFA] border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-mint-700">FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              คำถามที่พบบ่อย (รักษาสัตว์ มหาสารคาม)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqItems.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-1.5"
              >
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Location, Google Maps & Contact */}
      <section id="location" className="py-12 sm:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-[#FAFAFA] rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-mint-700">
                  Location &amp; Contact
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  ติดต่อคลินิก &amp; แผนที่การเดินทาง
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  สอบถามคิวตรวจ ปรึกษาอาการเบื้องต้น หรือจองคิวอาบน้ำและฝากเลี้ยงแมวได้ทุกช่องทาง
                </p>

                <div className="space-y-3 pt-1 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-mint-600 flex items-center justify-center shrink-0">
                      <MapPin size={15} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">ที่อยู่คลินิก</p>
                      <p className="text-slate-600 text-xs mt-0.5">{site.address}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-mint-600 flex items-center justify-center shrink-0">
                      <Clock size={15} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">เวลาทำการ</p>
                      <p className="text-slate-600 text-xs mt-0.5">{site.openingHours}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-mint-600 flex items-center justify-center shrink-0">
                      <Phone size={15} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">โทรศัพท์</p>
                      <a
                        href={`tel:${site.phone}`}
                        className="text-slate-900 font-extrabold text-base hover:text-mint-700 tabular-nums"
                      >
                        {site.phone}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200/80">
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-mint-600 hover:bg-mint-700 text-white font-bold text-xs transition-colors"
                >
                  <MapPin size={14} /> เปิดนำทางใน Google Maps <ExternalLink size={13} />
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors"
                >
                  <FacebookIcon size={14} /> ติดตามเพจ Facebook SmilePet
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-50 rounded-2xl border border-slate-200/80 overflow-hidden min-h-[360px]">
              <iframe
                title="แผนที่คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม"
                src="https://maps.google.com/maps?q=%E0%B8%84%E0%B8%A5%E0%B8%B4%E0%B8%99%E0%B8%B4%E0%B8%81%E0%B8%AA%E0%B8%A1%E0%B8%B2%E0%B8%A2%E0%B8%A5%E0%B9%8C%E0%B9%80%E0%B8%9E%E0%B9%87%E0%B8%97%E0%B8%A3%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B2%E0%B8%AA%E0%B8%B1%E0%B8%95%E0%B8%A7%E0%B9%8C+%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%AA%E0%B8%B2%E0%B8%A3%E0%B8%84%E0%B8%B2%E0%B8%A1&ll=16.2017764,103.2662395&z=16&output=embed"
                className="w-full h-full min-h-[360px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Light Clean Footer (Matching /find) */}
      <footer className="bg-[#FAFAFA] border-t border-slate-200/80 text-slate-500 py-8 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="text-center sm:text-left">
            <p className="text-slate-900 font-bold text-sm">{site.clinicName}</p>
            <p className="mt-0.5 text-slate-500">{site.address}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            <Link href="/find" className="text-slate-800 font-bold hover:text-mint-700 transition-colors">
              แจ้งสัตว์หาย (Find)
            </Link>
            <Link href="/blog" className="hover:text-slate-900 transition-colors">
              บทความ
            </Link>
            <a
              href={site.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Facebook
            </a>
            <a
              href={site.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Google Maps
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <Lock size={11} /> เจ้าหน้าที่
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
