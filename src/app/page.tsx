"use client";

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
} from "lucide-react";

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
    bar: "from-pink-400 to-rose-500",
    iconBg: "bg-pink-100 text-pink-600",
    badgeBg: "bg-pink-50 text-pink-700 border-pink-200",
    priceColor: "text-pink-600",
    hoverBorder: "hover:border-pink-300",
  },
  microscope: {
    bar: "from-[#8C5A47] to-[#5C3D2E]",
    iconBg: "bg-[#F5EBE6] text-[#6B4433]",
    badgeBg: "bg-[#FAF3EF] text-[#6B4433] border-[#E6D3C8]",
    priceColor: "text-[#6B4433]",
    hoverBorder: "hover:border-[#C9A390]",
  },
  syringe: {
    bar: "from-rose-400 to-pink-500",
    iconBg: "bg-rose-100 text-rose-600",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    priceColor: "text-rose-600",
    hoverBorder: "hover:border-rose-300",
  },
  scissors: {
    bar: "from-fuchsia-400 to-pink-500",
    iconBg: "bg-fuchsia-100 text-fuchsia-600",
    badgeBg: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
    priceColor: "text-fuchsia-600",
    hoverBorder: "hover:border-fuchsia-300",
  },
  home: {
    bar: "from-[#B87D63] to-[#7D4F3B]",
    iconBg: "bg-[#F7ECE6] text-[#8C5840]",
    badgeBg: "bg-[#FCF4F0] text-[#8C5840] border-[#E9D5CA]",
    priceColor: "text-[#8C5840]",
    hoverBorder: "hover:border-[#D4B09E]",
  },
  heart: {
    bar: "from-rose-500 to-[#6B4433]",
    iconBg: "bg-rose-100 text-rose-700",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    priceColor: "text-rose-700",
    hoverBorder: "hover:border-rose-300",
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

  const activeServices =
    cmsServices.filter((s) => s.active).length > 0
      ? cmsServices.filter((s) => s.active)
      : DEFAULT_SERVICES.map((s, idx) => ({ ...s, id: `default-${idx}` }));

  const publishedPosts = cmsPosts.filter((p) => p.status === "published").slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VeterinaryCare",
    name: site.clinicName,
    url: "https://smilepet.site",
    telephone: site.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address,
      addressLocality: "เมืองมหาสารคาม",
      addressRegion: "มหาสารคาม",
      postalCode: "44000",
      addressCountry: "TH",
    },
    sameAs: [site.facebookUrl].filter(Boolean),
    hasMap: site.googleMapsUrl,
  };

  return (
    <div className="min-h-screen bg-white text-[#4A3228] flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Sticky Public Navbar — Crisp White + Pink/Brown */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-pink-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            {site.logoUrl ? (
              <img
                src={site.logoUrl}
                alt={site.clinicName}
                className="w-10 h-10 object-contain rounded-xl border border-pink-100 p-0.5 bg-white shrink-0 shadow-xs"
              />
            ) : (
              <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-rose-500 text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                <Stethoscope size={20} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#4A3228] truncate">
                {site.clinicName}
              </p>
              <p className="text-[11px] text-pink-500 font-semibold hidden sm:block truncate">
                SmilePet Veterinary Clinic • Maha Sarakham
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#7C5A4B]">
            <a href="#services" className="hover:text-pink-600 transition-colors">
              บริการของเรา
            </a>
            <Link href="/blog" className="hover:text-pink-600 transition-colors">
              บทความดูแลสัตว์
            </Link>
            <a href="#location" className="hover:text-pink-600 transition-colors">
              แผนที่ & ติดต่อ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${site.phone}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white shadow-sm transition-all tabular-nums"
            >
              <Phone size={14} /> {site.phone}
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#5C3D2E] bg-[#FAF2EE] hover:bg-[#F3E4DC] transition-colors"
            >
              <Lock size={13} />
              <span>เจ้าหน้าที่</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section — Soft Blush Pink, Pure White & Warm Cocoa */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#FFF5F7] via-white to-[#FDF6F0] border-b border-pink-100/80">
        {/* Soft Decorative Pastel Blobs */}
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-pink-300/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-12 right-0 w-96 h-96 bg-[#E6C5B5]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-80 h-80 bg-rose-200/25 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-pink-200 text-pink-600 text-xs font-bold shadow-xs">
                <Sparkles size={14} className="text-pink-500" />
                <span>คลินิกรักษาสัตว์ครบวงจร จังหวัดมหาสารคาม</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.18] text-[#4A3228]">
                <span className="bg-gradient-to-r from-pink-600 via-rose-500 to-[#6B4433] bg-clip-text text-transparent">
                  {site.heroTitle}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-[#7C5A4B] leading-relaxed max-w-2xl">
                {site.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={`tel:${site.phone}`}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-bold text-sm shadow-md shadow-pink-500/20 transition-all"
                >
                  <Phone size={16} /> โทรนัดหมาย {site.phone}
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#5C3D2E] hover:bg-[#4A3228] text-white font-bold text-sm shadow-md shadow-[#5C3D2E]/20 transition-all"
                >
                  <FacebookIcon size={16} /> แชตเพจ Facebook
                </a>
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-pink-200 hover:border-pink-400 hover:bg-pink-50/50 text-[#5C3D2E] font-bold text-sm shadow-xs transition-all"
                >
                  <MapPin size={16} className="text-pink-500" /> นำทาง Google Maps
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-[#6B4433] font-semibold">
                <span className="inline-flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-lg border border-pink-100">
                  <Clock size={14} className="text-pink-500" /> {site.openingHours}
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-lg border border-pink-100">
                  <MapPin size={14} className="text-[#8C5840]" /> {site.address}
                </span>
              </div>
            </div>

            {/* Right Showcase Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-pink-100 shadow-2xl shadow-pink-900/10 overflow-hidden">
                <div className="relative h-56 w-full overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1000&q=80"
                    alt="สุนัขและแมวสุขภาพดี คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#4A3228]/75 via-[#4A3228]/20 to-transparent" />
                  <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 text-pink-600 text-xs font-bold shadow-sm">
                    <Star size={13} className="fill-pink-500 text-pink-500" /> ดูแลด้วยหัวใจ
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-base font-bold">พร้อมดูแลน้องหมา น้องแมว ทุกวัน</p>
                    <p className="text-xs text-pink-200">
                      สัตวแพทย์ประจำคลินิก • อบอุ่น เป็นกันเอง
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-pink-50 border border-pink-100">
                      <p className="font-bold text-[#5C3D2E] text-sm">🩺 OPD & ผ่าตัด</p>
                      <p className="text-pink-700/80 mt-0.5">ตรวจรักษา & ทำหมัน</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#FAF3EF] border border-[#EEDCD3]">
                      <p className="font-bold text-[#5C3D2E] text-sm">🔬 ตรวจเลือด & แล็บ</p>
                      <p className="text-[#8C5A47] mt-0.5">ค่าเลือด & คัดกรองโรค</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100">
                      <p className="font-bold text-[#5C3D2E] text-sm">✂️ อาบน้ำตัดขน</p>
                      <p className="text-rose-700/80 mt-0.5">สปาอ่อนโยน สะอาด</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#FDF6F0] border border-[#EFE0D5]">
                      <p className="font-bold text-[#5C3D2E] text-sm">🏠 โรงแรมแมว</p>
                      <p className="text-[#8C5A47] mt-0.5">ห้องแอร์แยกโซน</p>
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

      {/* Warm Cocoa & Pink Trust Strip */}
      <section className="bg-gradient-to-r from-[#5C3D2E] via-[#6B4433] to-pink-700 text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-pink-400/20 text-pink-200 flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">สัตวแพทย์ดูแลใกล้ชิด</p>
              <p className="text-xs text-pink-100/80">วินิจฉัยแม่นยำ ใส่ใจทุกเคส</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-pink-400/20 text-pink-200 flex items-center justify-center shrink-0">
              <Microscope size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">ตรวจเลือด & ผลแล็บแม่นยำ</p>
              <p className="text-xs text-pink-100/80">เก็บผลแล็บดิจิทัลย้อนหลังได้</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-pink-400/20 text-pink-200 flex items-center justify-center shrink-0">
              <Heart size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">สะอาด ปลอดภัย อ่อนโยน</p>
              <p className="text-xs text-pink-100/80">แยกโซนน้องหมา-น้องแมว</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-pink-400/20 text-pink-200 flex items-center justify-center shrink-0">
              <Clock size={22} />
            </div>
            <div>
              <p className="font-bold text-sm">เปิดให้บริการทุกวัน</p>
              <p className="text-xs text-pink-100/80">สะดวก รวดเร็ว ไม่ต้องรอนาน</p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-16 sm:py-20 bg-gradient-to-b from-[#FDF8F5] to-white border-b border-pink-100/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <span className="inline-block px-3 py-1 rounded-full bg-pink-100 text-pink-700 text-xs font-bold uppercase tracking-wider">
              Our Services
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#4A3228] mt-2">
              บริการทั้งหมดของคลินิกสมายล์เพ็ท
            </h2>
            <p className="text-sm text-[#7C5A4B] mt-2">
              ดูแลสุขภาพสัตว์เลี้ยงอย่างครบวงจร ตั้งแต่การป้องกันโรค การตรวจรักษา ไปจนถึงการอาบน้ำและฝากเลี้ยง
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeServices.map((srv) => {
              const theme = SERVICE_THEMES[srv.icon || "stethoscope"] || SERVICE_THEMES.stethoscope;
              return (
                <div
                  key={srv.id}
                  className={`bg-white rounded-2xl border border-[#EFE3DC] ${theme.hoverBorder} overflow-hidden hover:shadow-lg hover:shadow-pink-900/5 hover:-translate-y-0.5 transition-all flex flex-col justify-between`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.bar}`} />

                  {srv.imageUrl && (
                    <img
                      src={srv.imageUrl}
                      alt={srv.title}
                      className="w-full h-44 object-cover border-b border-pink-50"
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
                      <h3 className="text-base font-bold text-[#4A3228]">{srv.title}</h3>
                      <p className="text-xs sm:text-sm text-[#7C5A4B] leading-relaxed">
                        {srv.description}
                      </p>
                    </div>

                    {srv.priceText && (
                      <div className="pt-3 border-t border-pink-50 flex items-center justify-between text-xs">
                        <span className="text-[#A38375] font-medium">อัตราค่าบริการ</span>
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
      <section id="articles" className="py-16 sm:py-20 bg-white border-b border-pink-100/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#F5EBE6] text-[#6B4433] text-xs font-bold uppercase tracking-wider">
                Pet Care Knowledge & News
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#4A3228] mt-2">
                บทความดูแลสัตว์เลี้ยง & ข่าวสารคลินิก
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-pink-600 hover:text-pink-700"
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
                  className="group bg-white rounded-2xl border border-[#EFE3DC] overflow-hidden hover:shadow-lg hover:border-pink-300 transition-all flex flex-col"
                >
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-44 object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-36 bg-gradient-to-br from-pink-100 via-[#FFF5F7] to-[#F5EBE6] flex items-center justify-center text-pink-500">
                      <BookOpen size={34} />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                        {post.category}
                      </span>
                      <h3 className="text-base font-bold text-[#4A3228] group-hover:text-pink-600 transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      <p className="text-xs text-[#7C5A4B] line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 pt-2">
                      อ่านต่อ <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-gradient-to-r from-[#FFF5F7] via-white to-[#FDF6F0] rounded-3xl border border-pink-100 p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white text-pink-500 flex items-center justify-center mx-auto shadow-xs border border-pink-100">
                <BookOpen size={24} />
              </div>
              <p className="text-sm font-bold text-[#4A3228]">
                ติดตามบทความความรู้การดูแลสุนัข-แมว และโปรโมชั่นล่าสุดได้เร็วๆ นี้
              </p>
              <p className="text-xs text-[#8C6858]">
                ผู้ดูแลระบบสามารถเพิ่มบทความ SEO ได้จากเมนู &ldquo;จัดการเว็บไซต์ &amp; SEO&rdquo; ในระบบหลังบ้าน
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Location, Google Maps & Facebook Section */}
      <section
        id="location"
        className="py-16 sm:py-20 bg-gradient-to-b from-[#FFF5F7]/70 via-[#FDF8F5] to-[#FAF2EE]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Contact & Social Card */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-pink-100 shadow-lg shadow-pink-900/5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-pink-100 text-pink-700 text-xs font-bold uppercase tracking-wider">
                  Location & Contact
                </span>
                <h2 className="text-2xl font-extrabold text-[#4A3228]">
                  ติดต่อคลินิก & แผนที่การเดินทาง
                </h2>
                <p className="text-sm text-[#7C5A4B] leading-relaxed">
                  สอบถามคิวตรวจ ปรึกษาอาการเบื้องต้น หรือจองคิวอาบน้ำและโรงแรมแมวได้ทุกช่องทาง
                </p>

                <div className="space-y-3.5 pt-2 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                      <MapPin size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-[#4A3228] text-xs uppercase tracking-wide">
                        ที่อยู่คลินิก
                      </p>
                      <p className="text-[#7C5A4B] text-xs sm:text-sm mt-0.5">{site.address}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F5EBE6] text-[#6B4433] flex items-center justify-center shrink-0">
                      <Clock size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-[#4A3228] text-xs uppercase tracking-wide">
                        เวลาทำการ
                      </p>
                      <p className="text-[#7C5A4B] text-xs sm:text-sm mt-0.5">{site.openingHours}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <Phone size={17} />
                    </div>
                    <div>
                      <p className="font-bold text-[#4A3228] text-xs uppercase tracking-wide">
                        โทรศัพท์
                      </p>
                      <a
                        href={`tel:${site.phone}`}
                        className="text-pink-600 font-extrabold text-base hover:underline tabular-nums"
                      >
                        {site.phone}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-pink-50">
                <a
                  href={site.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-bold text-sm shadow-sm transition-all"
                >
                  <MapPin size={16} /> เปิดนำทางใน Google Maps <ExternalLink size={14} />
                </a>
                <a
                  href={site.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#5C3D2E] hover:bg-[#4A3228] text-white font-bold text-sm shadow-sm transition-all"
                >
                  <FacebookIcon size={16} /> ติดตามเพจ Facebook SmilePet มหาสารคาม
                </a>
              </div>
            </div>

            {/* Embedded Google Map */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-pink-100 overflow-hidden min-h-[380px] shadow-lg shadow-pink-900/5">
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

      {/* Warm Dark Cocoa Footer */}
      <footer className="bg-[#4A3228] text-[#DFC8BD] py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <p className="text-white font-bold text-sm">{site.clinicName}</p>
            <p className="mt-1 text-[#CBB0A3]">{site.address}</p>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={site.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-pink-300 transition-colors"
            >
              Facebook
            </a>
            <a
              href={site.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-pink-300 transition-colors"
            >
              Google Maps
            </a>
            <Link href="/blog" className="hover:text-pink-300 transition-colors">
              บทความ
            </Link>
            <Link href="/dashboard" className="hover:text-pink-300 transition-colors">
              ระบบหลังบ้าน
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
