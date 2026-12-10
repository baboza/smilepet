"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, ArrowRight, Stethoscope, Phone } from "lucide-react";

import {
  CMS_QUERY_KEYS,
  DEFAULT_SITE_CONFIG,
  fetchCmsPosts,
  fetchPublicSiteConfig,
} from "@/lib/cms";
import { SearchBar } from "@/components/ui/SearchBar";

export default function PublicBlogPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ทั้งหมด");

  const { data: site = DEFAULT_SITE_CONFIG } = useQuery({
    queryKey: CMS_QUERY_KEYS.publicSite,
    queryFn: fetchPublicSiteConfig,
  });

  const { data: posts = [], isLoading } = useQuery({
    queryKey: CMS_QUERY_KEYS.posts,
    queryFn: fetchCmsPosts,
  });

  const publishedPosts = useMemo(
    () => posts.filter((p) => p.status === "published"),
    [posts]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    publishedPosts.forEach((p) => set.add(p.category || "ทั่วไป"));
    return ["ทั้งหมด", ...Array.from(set)];
  }, [publishedPosts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedPosts.filter((p) => {
      if (category !== "ทั้งหมด" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [publishedPosts, search, category]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white/95 backdrop-blur-md border-b border-mint-100 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-mint-500 to-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Stethoscope size={17} />
            </div>
            <span className="truncate">{site.clinicName}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-mint-50 hover:text-mint-700"
            >
              <ArrowLeft size={14} /> หน้าแรก
            </Link>
            <a
              href={`tel:${site.phone}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 text-white shadow-xs"
            >
              <Phone size={13} /> {site.phone}
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 space-y-8 flex-1">
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              บทความดูแลสัตว์เลี้ยง & ข่าวสารคลินิก
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              สาระความรู้จากทีมสัตวแพทย์ {site.clinicName}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="ค้นหาบทความ..."
              className="max-w-md flex-1"
            />
            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    category === cat
                      ? "bg-mint-600 text-white shadow-xs"
                      : "bg-white border border-mint-100 text-slate-600 hover:bg-mint-50 hover:text-mint-700"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-64 bg-white rounded-2xl animate-pulse border border-slate-200/80" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:shadow-md transition-all flex flex-col"
              >
                {post.coverImage ? (
                  <img
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-36 bg-mint-50 flex items-center justify-center text-mint-600">
                    <BookOpen size={30} />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-mint-50 text-mint-700">
                      {post.category}
                    </span>
                    <h2 className="text-base font-bold text-slate-900 group-hover:text-mint-700 line-clamp-2">
                      {post.title}
                    </h2>
                    <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-mint-700 pt-2">
                    อ่านบทความ <ArrowRight size={13} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-16 text-center">
            <BookOpen size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ยังไม่มีบทความในหมวดหมู่นี้</p>
          </div>
        )}
      </main>
    </div>
  );
}
