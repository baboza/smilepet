"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { AlertCircle, ArrowLeft, Award, Heart, MapPin, ShieldCheck, Sparkles } from "lucide-react";

import { db } from "@/lib/firebase/config";
import { getPetHeroRank, type PetHeroProfile } from "@/lib/lostFoundUtils";

export default function PetHeroLeaderboardPage() {
  const { data: heroes = [], isLoading } = useQuery<PetHeroProfile[]>({
    queryKey: ["pet-heroes-leaderboard"],
    queryFn: async () => {
      const snap = await getDocs(
        query(collection(db, "pet_heroes"), orderBy("points", "desc"), limit(50))
      );
      return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as any) }) as PetHeroProfile);
    },
    staleTime: 1000 * 60 * 5,
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white/95 backdrop-blur-md border-b border-mint-100 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700 hover:text-mint-700"
          >
            <ArrowLeft size={16} /> กลับหน้าประกาศ SmilePet Find
          </Link>
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold"
          >
            <AlertCircle size={13} /> แจ้งหาย / พบหลง
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Banner */}
        <section className="bg-gradient-to-br from-amber-50 via-white to-mint-50 rounded-3xl border border-amber-200/80 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
            <Award size={14} /> SmilePet Find • ทำเนียบ Pet Hero
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            ทำเนียบฮีโร่คนรักสัตว์ทั่วไทย
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
            พื้นที่เชิดชูอาสาสมัครและพลเมืองดีที่ช่วยแจ้งพบสัตว์หลงทาง ส่งเบาะแส และพาน้องๆ กลับสู่อ้อมกอดเจ้าของอย่างปลอดภัย
            (สะสมแต้มความดีแทนระบบสินน้ำใจ เพื่อป้องกันมิจฉาชีพและสร้างสังคมคนรักสัตว์ที่อบอุ่น)
          </p>

          {/* How points work */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="bg-white rounded-2xl border border-amber-100 p-3.5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                +30
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">พาน้องกลับบ้านสำเร็จ</p>
                <p className="text-[11px] text-slate-500">เมื่อเจ้าของกดยืนยันผู้ช่วยเหลือ</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-mint-100 p-3.5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-mint-100 text-mint-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                +10
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">แจ้งพบสัตว์พลัดหลง</p>
                <p className="text-[11px] text-slate-500">ลงประกาศช่วยตามหาเจ้าของ</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-blue-100 p-3.5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                +5
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">แจ้งเบาะแสที่เป็นประโยชน์</p>
                <p className="text-[11px] text-slate-500">ช่วยปักหมุด/ส่งภาพจุดที่พบน้อง</p>
              </div>
            </div>
          </div>
        </section>

        {/* Leaderboard List */}
        <section className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles size={16} className="text-amber-500" />
              อันดับ Pet Hero สูงสุด ({heroes.length} ท่าน)
            </h2>
            <span className="text-[11px] text-slate-400">อัปเดตอัตโนมัติ</span>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">กำลังโหลดอันดับ Pet Hero...</div>
          ) : heroes.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Heart size={32} className="mx-auto text-mint-500" />
              <p className="text-sm font-bold text-slate-800">
                ยังไม่มีรายชื่อในทำเนียบฮีโร่ขณะนี้
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                ล็อกอินด้วยบัญชี Google ในหน้าแจ้งสัตว์หาย แล้วร่วมแจ้งเบาะแสหรือช่วยพบสัตว์หลงเพื่อเป็นฮีโร่คนแรกของชุมชนได้เลยครับ
              </p>
              <Link
                href="/find"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold"
              >
                <MapPin size={14} /> ไปหน้ากระดานสัตว์หาย
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {heroes.map((hero, idx) => {
                const rank = getPetHeroRank(hero.points || 0);
                const isTop3 = idx < 3;
                return (
                  <div
                    key={hero.uid}
                    className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                      isTop3 ? "bg-amber-50/25" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? "bg-amber-400 text-amber-950"
                            : idx === 1
                              ? "bg-slate-300 text-slate-900"
                              : idx === 2
                                ? "bg-orange-200 text-orange-950"
                                : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {hero.photoURL ? (
                        <img
                          src={hero.photoURL}
                          alt={hero.displayName}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-mint-100 text-mint-700 flex items-center justify-center text-base font-bold shrink-0">
                          {rank.emoji}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {hero.displayName || "อาสาสมัครคนรักสัตว์"}
                          </p>
                          <span
                            className={`hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full border ${rank.badgeClass}`}
                          >
                            {rank.emoji} {rank.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          ช่วยกลับบ้าน: {hero.reunitedCount || 0} • แจ้งเบาะแส:{" "}
                          {hero.sightingCount || 0} • แจ้งพบหลง: {hero.foundCount || 0}
                        </p>
                      </div>
                    </div>

                    <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold shrink-0 tabular-nums">
                      {hero.points || 0} แต้ม
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck size={14} className="text-mint-600" />
          <span>คะแนนความดีใช้เพื่อเชิดชูเกียรติในชุมชนเท่านั้น ไม่สามารถแลกเป็นเงินได้</span>
        </div>
      </main>
    </div>
  );
}
