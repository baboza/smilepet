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
    <div className="min-h-screen bg-[#FDF8F5] flex flex-col">
      <header className="bg-white border-b border-pink-100 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#4A3228]">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center">
              <Stethoscope size={17} />
            </div>
            <span className="truncate">{site.clinicName}</span>
          </Link>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#7C5A4B] hover:bg-pink-50"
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
              <div className="mt-8 p-6 rounded-2xl bg-[#FFF5F7] border border-pink-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-[#4A3228] text-base">
                    ต้องการปรึกษาสัตวแพทย์เพิ่มเติม?
                  </p>
                  <p className="text-xs text-[#7C5A4B] mt-0.5">
                    {site.clinicName} • {site.openingHours}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${site.phone}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white text-xs font-bold"
                  >
                    <Phone size={14} /> โทร {site.phone}
                  </a>
                  <a
                    href={site.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5C3D2E] hover:bg-[#4A3228] text-white text-xs font-bold"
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
      </main>
    </div>
  );
}
