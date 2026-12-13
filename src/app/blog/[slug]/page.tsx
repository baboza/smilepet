"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, Phone, Stethoscope, MessageCircle } from "lucide-react";

import {
  CMS_QUERY_KEYS,
  DEFAULT_SITE_CONFIG,
  fetchCmsPosts,
  fetchPublicSiteConfig,
} from "@/lib/cms";
import {
  CoffeeSupportBanner,
} from "@/components/lost-found/CommunitySupportSection";

export default function BlogPostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const decodedSlug = decodeURIComponent(slug);

  const { data: site = DEFAULT_SITE_CONFIG } = useQuery({
    queryKey: CMS_QUERY_KEYS.publicSite,
    queryFn: fetchPublicSiteConfig,
  });

  const { data: posts = [], isLoading } = useQuery({
    queryKey: CMS_QUERY_KEYS.posts,
    queryFn: fetchCmsPosts,
  });

  const post = posts.find(
    (p) => p.slug === decodedSlug || p.slug === slug || p.id === decodedSlug
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white/95 backdrop-blur-md border-b border-mint-100 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-mint-500 to-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Stethoscope size={17} />
            </div>
            <span className="truncate">{site.clinicName}</span>
          </Link>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-mint-50 hover:text-mint-700"
          >
            <ArrowLeft size={14} /> บทความทั้งหมด
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 flex-1">
        {isLoading ? (
          <div className="bg-white rounded-2xl p-8 h-96 animate-pulse border border-slate-200/80" />
        ) : post ? (
          <article className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
            {post.coverImage && (
              <img
                src={post.coverImage}
                alt={post.title}
                className="w-full max-h-[420px] object-cover border-b border-slate-100"
              />
            )}

            <div className="p-6 sm:p-10 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="px-2.5 py-1 rounded-md font-bold bg-mint-50 text-mint-700">
                    {post.category}
                  </span>
                  {post.createdAt && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Calendar size={13} />
                      {new Date(post.createdAt).toLocaleDateString("th-TH", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
                  {post.title}
                </h1>
                {post.excerpt && (
                  <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}
              </div>

              <div className="pt-6 border-t border-slate-100 text-slate-800 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {post.content}
              </div>

              {/* Clinic Contact CTA Box */}
              <div className="mt-8 p-6 rounded-2xl bg-mint-50 border border-mint-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-slate-900 text-base">
                    ต้องการปรึกษาสัตวแพทย์เพิ่มเติม?
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {site.clinicName} • {site.openingHours}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${site.phone}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 text-white text-xs font-bold shadow-xs"
                  >
                    <Phone size={14} /> โทร {site.phone}
                  </a>
                  <a
                    href={site.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs"
                  >
                    <MessageCircle size={14} /> แชต Facebook
                  </a>
                </div>
              </div>
            </div>
          </article>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-16 text-center space-y-3">
            <p className="text-base font-bold text-slate-700">ไม่พบบทความที่ต้องการ</p>
            <Link
              href="/blog"
              className="inline-flex items-center gap-1 text-xs font-bold text-mint-700 hover:underline"
            >
              <ArrowLeft size={14} /> กลับไปหน้ารวมบทความ
            </Link>
          </div>
        )}

        <div className="mt-8 space-y-4">
          {/* Internal SEO Cross-Link to SmilePet Find */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-mint-700">
                SmilePet Find • บริการฟรี 77 จังหวัด
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900">
                ศูนย์แจ้งหมาหาย แมวหาย และเครื่องมือสร้างโปสเตอร์ตามหาฟรี
              </p>
              <p className="text-xs text-slate-500">
                ปักหมุดแผนที่ GPS แจ้งเบาะแสใกล้เคียง และสร้างรูปป้ายประกาศแชร์ Facebook/LINE ได้ทันที
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/find"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
              >
                แจ้งสัตว์หาย / พบหลง
              </Link>
              <Link
                href="/find/poster"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-mint-50 hover:bg-mint-100 border border-mint-200 text-mint-800 text-xs font-bold transition-colors"
              >
                สร้างโปสเตอร์ฟรี
              </Link>
            </div>
          </div>

          <CoffeeSupportBanner />
        </div>
      </main>
    </div>
  );
}
