"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { useQuery } from "@tanstack/react-query";
import {
  Stethoscope,
  ShieldCheck,
  Activity,
  ShoppingCart,
  PieChart,
  Loader2,
} from "lucide-react";

import { useAuth } from "@/features/auth/contexts/AuthContext";
import { auth } from "@/lib/firebase/config";
import { fetchClinicSettings, QUERY_KEYS } from "@/lib/queries";

const HIGHLIGHTS = [
  {
    icon: Stethoscope,
    title: "OPD & ผลแล็บครบในที่เดียว",
    desc: "บันทึกการตรวจ วินิจฉัย และแนบไฟล์ค่าเลือด / X-Ray ได้ทันที",
  },
  {
    icon: Activity,
    title: "บริหารคิวทุกแผนกเรียลไทม์",
    desc: "นัดหมาย อาบน้ำตัดขน ฝากเลี้ยงแมว ผู้ป่วยใน และแจ้งเตือนวัคซีน",
  },
  {
    icon: ShoppingCart,
    title: "POS เชื่อม Loyverse + พิมพ์ 58mm",
    desc: "คิดเงิน ตัดสต็อก และพิมพ์ใบเสร็จออกเครื่อง Xprinter Bluetooth",
  },
  {
    icon: PieChart,
    title: "รายงานบัญชี & สถิติองค์กร",
    desc: "วิเคราะห์ยอดขาย ช่องทางชำระเงิน และส่งออกไฟล์ CSV ได้ในคลิกเดียว",
  },
];

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const { data: clinicData } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  const handleGoogleLogin = async () => {
    setError(null);
    setIsSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      if (err?.code !== "auth/popup-closed-by-user") {
        setError(err.message || "ไม่สามารถเข้าสู่ระบบด้วย Google ได้");
      }
      setIsSigningIn(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-mint-600 text-white flex items-center justify-center shadow-sm">
            <Stethoscope size={22} />
          </div>
          <p className="text-slate-500 font-semibold text-sm">กำลังตรวจสอบสิทธิ์...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Enterprise Brand Showcase (7 cols on desktop) */}
      <div className="hidden lg:flex lg:col-span-7 relative bg-slate-900 text-white flex-col justify-between p-12 xl:p-16 overflow-hidden">
        {/* Subtle Gradient Glows */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-mint-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center gap-3">
          {clinicData?.logoUrl ? (
            <img
              src={clinicData.logoUrl}
              alt="Clinic Logo"
              className="w-11 h-11 rounded-xl bg-white p-1 object-contain"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-mint-600 text-white flex items-center justify-center shadow-sm">
              <Stethoscope size={22} />
            </div>
          )}
          <div>
            <p className="text-base font-bold tracking-tight">
              {clinicData?.clinicName || "SmilePet Clinic"}
            </p>
            <p className="text-xs text-slate-400">Enterprise Veterinary Management</p>
          </div>
        </div>

        {/* Center Headline & Feature Grid */}
        <div className="relative z-10 max-w-2xl space-y-8 my-auto py-10">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-mint-500/15 text-mint-300 border border-mint-500/20">
              <ShieldCheck size={14} /> ระบบบริหารจัดการคลินิกรักษาสัตว์
            </span>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
              จัดการทุกแผนกของคลินิก
              <br />
              <span className="text-mint-400">รวดเร็ว ครบวงจร ในระบบเดียว</span>
            </h2>
            <p className="text-sm text-slate-400 max-w-lg leading-relaxed">
              ออกแบบมาเพื่อสัตวแพทย์และทีมงานคลินิกโดยเฉพาะ เชื่อมต่อประวัติการรักษา ตารางนัดหมาย
              และระบบคิดเงิน Loyverse POS อย่างไร้รอยต่อ
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2"
                >
                  <div className="w-9 h-9 rounded-xl bg-mint-500/15 text-mint-400 flex items-center justify-center">
                    <Icon size={18} />
                  </div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 border-t border-white/10 pt-5">
          <span>{clinicData?.address || "Cloud-Based Veterinary Platform"}</span>
          <span>{clinicData?.phone ? `โทร ${clinicData.phone}` : "SmilePet v2.0"}</span>
        </div>
      </div>

      {/* Right Login Panel (5 cols on desktop, full screen on mobile) */}
      <div className="lg:col-span-5 flex flex-col justify-center items-center px-6 py-12 sm:px-12 bg-slate-50 lg:bg-white">
        <div className="w-full max-w-sm bg-white lg:bg-transparent p-7 lg:p-0 rounded-2xl lg:rounded-none border lg:border-0 border-slate-200/80 shadow-sm lg:shadow-none">
          <div className="flex flex-col items-center lg:items-start mb-8">
            {clinicData?.logoUrl ? (
              <div className="w-16 h-16 mb-5 rounded-2xl overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-1.5 shadow-xs">
                <img
                  src={clinicData.logoUrl}
                  alt="Clinic Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-14 h-14 mb-5 rounded-2xl bg-mint-600 text-white flex items-center justify-center shadow-sm">
                <Stethoscope size={28} />
              </div>
            )}

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight text-center lg:text-left">
              เข้าสู่ระบบคลินิก
            </h1>
            <p className="text-sm text-slate-500 mt-1 text-center lg:text-left">
              {clinicData?.clinicName || "SmilePet Clinic"} • สำหรับบุคลากรและสัตวแพทย์
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-3 bg-white border border-slate-300 text-slate-800 px-4 py-3.5 rounded-xl hover:bg-slate-50 hover:border-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-mint-500/30 active:scale-[0.99] shadow-xs disabled:opacity-60"
          >
            {isSigningIn ? (
              <Loader2 size={18} className="animate-spin text-mint-600" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            )}
            <span className="font-semibold text-sm">
              {isSigningIn ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบด้วย Google"}
            </span>
          </button>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center lg:text-left space-y-1">
            <p className="text-xs text-slate-500">
              กรุณาใช้อีเมล Google ที่ได้รับสิทธิ์จากผู้ดูแลระบบคลินิก
            </p>
            <p className="text-[11px] text-slate-400">
              Protected by Firebase Authentication • SmilePet Clinic
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
