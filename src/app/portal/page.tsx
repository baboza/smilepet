"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Phone,
  ShieldCheck,
  Syringe,
  BugOff,
  PawPrint,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  Loader2,
  Stethoscope,
  ArrowLeft,
} from "lucide-react";
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from "firebase/auth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useQuery } from "@tanstack/react-query";

import { auth, db } from "@/lib/firebase/config";
import { useAuth } from "@/features/auth/contexts/AuthContext";
import { fetchClinicSettings, QUERY_KEYS } from "@/lib/queries";

const normalizeThaiPhoneLocal = (raw: string) => {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("66") && digits.length >= 11) {
    return "0" + digits.slice(2);
  }
  return digits;
};

const toThaiE164 = (raw: string) => {
  const local = normalizeThaiPhoneLocal(raw);
  if (local.startsWith("0") && local.length >= 9) {
    return "+66" + local.slice(1);
  }
  if (raw.trim().startsWith("+")) return raw.trim();
  return "+66" + local;
};

const getTodayStr = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split("T")[0];
};

const formatDiffStatus = (nextDateStr: string | null | undefined, todayStr: string) => {
  if (!nextDateStr) return null;
  const dNext = new Date(nextDateStr);
  const dToday = new Date(todayStr);
  if (isNaN(dNext.getTime()) || isNaN(dToday.getTime())) return null;

  dNext.setHours(0, 0, 0, 0);
  dToday.setHours(0, 0, 0, 0);

  const diffDays = Math.round((dToday.getTime() - dNext.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 0) {
    const months = Math.floor(diffDays / 30);
    const remDays = diffDays % 30;
    const durationText =
      months > 0 ? `${months} เดือน${remDays > 0 ? ` ${remDays} วัน` : ""}` : `${diffDays} วัน`;
    return {
      isOverdue: true,
      isDueToday: false,
      days: diffDays,
      label: `ขาดนัดมาแล้ว ${durationText}`,
    };
  }
  if (diffDays === 0) {
    return {
      isOverdue: false,
      isDueToday: true,
      days: 0,
      label: "ครบกำหนดวันนี้",
    };
  }
  const remain = Math.abs(diffDays);
  return {
    isOverdue: false,
    isDueToday: false,
    days: remain,
    label: `อีก ${remain} วันถึงนัด`,
  };
};

const fetchCustomerPetsData = async (phoneNumber: string) => {
  const localPhone = normalizeThaiPhoneLocal(phoneNumber);
  if (!localPhone) return { owner: null, pets: [] };

  const ownersSnap = await getDocs(collection(db, "owners"));
  const matchedOwnerDoc = ownersSnap.docs.find((d) => {
    const data = d.data() as any;
    return normalizeThaiPhoneLocal(data.phone || "") === localPhone;
  });

  if (!matchedOwnerDoc) {
    return { owner: null, pets: [] };
  }

  const ownerData = { id: matchedOwnerDoc.id, ...(matchedOwnerDoc.data() as any) };

  const petsSnap = await getDocs(
    query(collection(db, "pets"), where("ownerId", "==", matchedOwnerDoc.id))
  );

  const pets = await Promise.all(
    petsSnap.docs.map(async (petDoc) => {
      const petData = petDoc.data() as any;
      const [vacSnap, paraSnap] = await Promise.all([
        getDocs(query(collection(db, "vaccinations"), where("petId", "==", petDoc.id))),
        getDocs(query(collection(db, "parasite_preventions"), where("petId", "==", petDoc.id))),
      ]);

      const vaccines = vacSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      const parasites = paraSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      const latestVacWithNext = vaccines.find((v) => v.nextAppointmentDate) || vaccines[0] || null;
      const latestParaWithNext =
        parasites.find((p) => p.nextAppointmentDate) || parasites[0] || null;

      return {
        id: petDoc.id,
        name: petData.name || "ไม่ระบุชื่อ",
        species: petData.species || "แมว",
        breed: petData.breed || "-",
        status: petData.status || "มีชีวิต",
        photoUrl: petData.imageUrl || petData.photoUrl || "",
        vaccines,
        parasites,
        nextVaccineDate: latestVacWithNext?.nextAppointmentDate || null,
        nextParasiteDate: latestParaWithNext?.nextAppointmentDate || null,
      };
    })
  );

  return { owner: ownerData, pets };
};

export default function CustomerPortalPage() {
  const { user, loading } = useAuth();
  const [phoneInput, setPhoneInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const todayStr = useMemo(() => getTodayStr(), []);

  const { data: clinic } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    staleTime: 10 * 60 * 1000,
  });

  const activePhone = user?.phoneNumber || "";

  const { data: portalData, isLoading: dataLoading } = useQuery({
    queryKey: ["customer-portal", activePhone],
    queryFn: () => fetchCustomerPetsData(activePhone),
    enabled: Boolean(user && activePhone),
  });

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const local = normalizeThaiPhoneLocal(phoneInput);
    if (local.length < 9 || local.length > 10) {
      setAuthError("กรุณากรอกเบอร์โทรศัพท์มือถือให้ถูกต้อง (เช่น 0812345678)");
      return;
    }

    setIsSendingOtp(true);
    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      const container = document.getElementById("recaptcha-container");
      if (container) container.innerHTML = "";

      recaptchaRef.current = new RecaptchaVerifier(auth, "recaptcha-container", {
        size: "invisible",
      });
      const phoneE164 = toThaiE164(phoneInput);
      const confirmation = await signInWithPhoneNumber(auth, phoneE164, recaptchaRef.current);
      setConfirmationResult(confirmation);
    } catch (err: any) {
      console.error("Send OTP error:", err);
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      setAuthError(
        err?.code === "auth/invalid-app-credential"
          ? "ยืนยัน reCAPTCHA ไม่ผ่าน (auth/invalid-app-credential) — กรุณาเปิดผ่าน http://localhost:3000 หรือโดเมนที่อนุญาตใน Firebase และปิดตัวบล็อกโฆษณา/reCAPTCHA"
          : err?.message?.includes("region")
            ? "ยังไม่ได้เปิดใช้งานส่ง SMS OTP สำหรับประเทศไทย (+66) ใน Firebase Console (SMS Region Policy)"
            : err?.code === "auth/operation-not-allowed"
              ? "ระบบยังไม่ได้เปิดใช้งานการเข้าสู่ระบบด้วยเบอร์โทร (Phone Auth) ใน Firebase Console"
              : err?.code === "auth/too-many-requests"
                ? "ส่ง OTP บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่"
                : err?.message || "ไม่สามารถส่งรหัส OTP ได้ กรุณาตรวจสอบเบอร์โทรศัพท์"
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setAuthError(null);

    if (otpInput.trim().length !== 6) {
      setAuthError("กรุณากรอกรหัส OTP 6 หลัก");
      return;
    }

    setIsVerifyingOtp(true);
    try {
      await confirmationResult.confirm(otpInput.trim());
    } catch (err: any) {
      console.error("Verify OTP error:", err);
      setAuthError("รหัส OTP ไม่ถูกต้องหรือหมดอายุ กรุณาลองใหม่");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setConfirmationResult(null);
    setOtpInput("");
    setPhoneInput("");
  };

  const summary = useMemo(() => {
    const pets = portalData?.pets || [];
    let totalVaccines = 0;
    let totalParasites = 0;
    let overdueCount = 0;

    for (const p of pets) {
      totalVaccines += p.vaccines.length;
      totalParasites += p.parasites.length;
      if (p.status !== "เสียชีวิตแล้ว") {
        const vStatus = formatDiffStatus(p.nextVaccineDate, todayStr);
        const pStatus = formatDiffStatus(p.nextParasiteDate, todayStr);
        if (vStatus?.isOverdue) overdueCount++;
        if (pStatus?.isOverdue) overdueCount++;
      }
    }
    return {
      petCount: pets.length,
      totalVaccines,
      totalParasites,
      overdueCount,
    };
  }, [portalData, todayStr]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 size={28} className="animate-spin text-mint-600" />
      </div>
    );
  }

  // Not signed in (or signed in without phone number) -> Phone + OTP Login Screen
  if (!user || !user.phoneNumber) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-mint-50/70 via-slate-50 to-white flex flex-col items-center justify-center p-4">
        <div id="recaptcha-container" />

        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft size={14} /> หน้าแรก
            </Link>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-mint-50 text-mint-700 border border-mint-200/70">
              สำหรับเจ้าของสัตว์เลี้ยง
            </span>
          </div>

          <div className="text-center space-y-2">
            {clinic?.logoUrl ? (
              <img
                src={clinic.logoUrl}
                alt={clinic.clinicName || "Clinic"}
                className="w-14 h-14 mx-auto object-contain rounded-2xl border border-slate-100 p-1 bg-white"
              />
            ) : (
              <div className="w-14 h-14 mx-auto rounded-2xl bg-mint-600 text-white flex items-center justify-center shadow-sm">
                <Stethoscope size={26} />
              </div>
            )}
            <h1 className="text-xl font-bold text-slate-900">
              สมุดวัคซีน & สุขภาพสัตว์เลี้ยง
            </h1>
            <p className="text-xs text-slate-500">
              เข้าสู่ระบบด้วยเบอร์โทรศัพท์ที่ลงทะเบียนไว้กับคลินิก (ไม่ต้องใช้ Gmail หรือรหัสผ่าน)
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {authError}
            </div>
          )}

          {!confirmationResult ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  เบอร์โทรศัพท์มือถือ
                </label>
                <div className="relative">
                  <Phone
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full pl-10 pr-4 py-3 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500 tabular-nums"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSendingOtp}
                className="w-full py-3.5 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
              >
                {isSendingOtp ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> กำลังส่ง OTP...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} /> ขอรับรหัส OTP ทาง SMS
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="p-3 rounded-xl bg-mint-50/70 border border-mint-100 text-xs text-mint-800">
                ส่งรหัส OTP 6 หลักไปที่{" "}
                <strong className="tabular-nums">{normalizeThaiPhoneLocal(phoneInput)}</strong>{" "}
                แล้ว
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  กรอกรหัส OTP 6 หลัก
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="xxxxxx"
                  className="w-full px-4 py-3 text-center text-lg font-bold tracking-[0.4em] border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500 tabular-nums"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isVerifyingOtp}
                className="w-full py-3.5 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
              >
                {isVerifyingOtp ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> กำลังตรวจสอบ...
                  </>
                ) : (
                  "ยืนยันรหัส OTP"
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setConfirmationResult(null);
                  setOtpInput("");
                  setAuthError(null);
                }}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                เปลี่ยนเบอร์โทรศัพท์
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Signed in with Phone Number -> Customer Pet Health Portal
  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-mint-600 text-white flex items-center justify-center shrink-0">
              <PawPrint size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {portalData?.owner?.name || "สมุดสุขภาพสัตว์เลี้ยง"}
              </h1>
              <p className="text-xs text-slate-500 tabular-nums truncate">
                เบอร์ {normalizeThaiPhoneLocal(activePhone)}
                {clinic?.clinicName ? ` • ${clinic.clinicName}` : ""}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors shrink-0"
          >
            <LogOut size={14} /> ออกจากระบบ
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        {dataLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
            ))}
          </div>
        ) : !portalData?.owner ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-3">
            <PawPrint size={36} className="mx-auto text-slate-300" />
            <h2 className="text-base font-bold text-slate-900">
              ยังไม่พบข้อมูลทะเบียนสำหรับเบอร์ {normalizeThaiPhoneLocal(activePhone)}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              กรุณาติดต่อเจ้าหน้าที่คลินิกเพื่อลงทะเบียนหรืออัปเดตเบอร์โทรศัพท์ให้ตรงกับข้อมูลเจ้าของสัตว์เลี้ยง
              {clinic?.phone ? ` (โทร ${clinic.phone})` : ""}
            </p>
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-xs font-medium text-slate-500">สัตว์เลี้ยงของคุณ</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {summary.petCount} <span className="text-xs font-medium text-slate-500">ตัว</span>
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-xs font-medium text-slate-500">ฉีดวัคซีนรวม</p>
                <p className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
                  {summary.totalVaccines}{" "}
                  <span className="text-xs font-medium text-slate-500">เข็ม</span>
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-xs font-medium text-slate-500">กำจัดเห็บหมัดรวม</p>
                <p className="text-2xl font-bold text-mint-700 mt-1 tabular-nums">
                  {summary.totalParasites}{" "}
                  <span className="text-xs font-medium text-slate-500">ครั้ง</span>
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-xs font-medium text-slate-500">เลยกำหนดนัด</p>
                <p
                  className={`text-2xl font-bold mt-1 tabular-nums ${
                    summary.overdueCount > 0 ? "text-red-600" : "text-slate-900"
                  }`}
                >
                  {summary.overdueCount}{" "}
                  <span className="text-xs font-medium text-slate-500">รายการ</span>
                </p>
              </div>
            </div>

            {/* Pet Cards */}
            {portalData.pets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-sm text-slate-500">
                ยังไม่มีข้อมูลสัตว์เลี้ยงในทะเบียนของคุณ
              </div>
            ) : (
              <div className="space-y-4">
                {portalData.pets.map((pet: any) => {
                  const isDeceased = pet.status === "เสียชีวิตแล้ว";
                  const vacStatus = isDeceased
                    ? null
                    : formatDiffStatus(pet.nextVaccineDate, todayStr);
                  const paraStatus = isDeceased
                    ? null
                    : formatDiffStatus(pet.nextParasiteDate, todayStr);

                  return (
                    <div
                      key={pet.id}
                      className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs"
                    >
                      {/* Pet Header */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center gap-3.5">
                        {pet.photoUrl ? (
                          <img
                            src={pet.photoUrl}
                            alt={pet.name}
                            className={`w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0 ${
                              isDeceased ? "grayscale" : ""
                            }`}
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-mint-50 text-2xl flex items-center justify-center border border-mint-100 shrink-0">
                            {pet.species === "แมว" ? "🐱" : "🐶"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base font-bold text-slate-900">{pet.name}</h2>
                            {isDeceased && (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded-full">
                                เสียชีวิตแล้ว
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {pet.species} • พันธุ์ {pet.breed}
                          </p>
                        </div>
                      </div>

                      {/* Vaccine & Parasite Grid */}
                      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Vaccination Section */}
                        <div className="rounded-xl bg-blue-50/40 border border-blue-100 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-900">
                              <Syringe size={16} className="text-blue-600" />
                              วัคซีน ({pet.vaccines.length} เข็ม)
                            </span>
                            {vacStatus && (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  vacStatus.isOverdue
                                    ? "bg-red-100 text-red-700"
                                    : vacStatus.isDueToday
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-mint-100 text-mint-800"
                                }`}
                              >
                                {vacStatus.isOverdue ? (
                                  <AlertTriangle size={12} />
                                ) : vacStatus.isDueToday ? (
                                  <Clock size={12} />
                                ) : (
                                  <CheckCircle2 size={12} />
                                )}
                                {vacStatus.label}
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-slate-700 flex items-center gap-1.5">
                            <Calendar size={13} className="text-blue-500 shrink-0" />
                            <span>
                              นัดครั้งต่อไป:{" "}
                              <strong className="tabular-nums">
                                {pet.nextVaccineDate || "ยังไม่มีกำหนดนัด"}
                              </strong>
                            </span>
                          </div>

                          {pet.vaccines.length > 0 ? (
                            <div className="space-y-1.5 pt-2 border-t border-blue-100/80 max-h-40 overflow-y-auto">
                              {pet.vaccines.map((v: any) => (
                                <div
                                  key={v.id}
                                  className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-blue-100/60"
                                >
                                  <span className="font-semibold text-slate-800 truncate">
                                    {v.vaccineName || "ฉีดวัคซีน"}
                                  </span>
                                  <span className="text-[11px] text-slate-500 tabular-nums shrink-0 ml-2">
                                    {v.date || "-"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400">ยังไม่มีประวัติการฉีดวัคซีน</p>
                          )}
                        </div>

                        {/* Parasite / Flea & Tick Section */}
                        <div className="rounded-xl bg-mint-50/40 border border-mint-100 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-mint-900">
                              <BugOff size={16} className="text-mint-600" />
                              กำจัดเห็บหมัด / ปรสิต ({pet.parasites.length} ครั้ง)
                            </span>
                            {paraStatus && (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  paraStatus.isOverdue
                                    ? "bg-red-100 text-red-700"
                                    : paraStatus.isDueToday
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-mint-100 text-mint-800"
                                }`}
                              >
                                {paraStatus.isOverdue ? (
                                  <AlertTriangle size={12} />
                                ) : paraStatus.isDueToday ? (
                                  <Clock size={12} />
                                ) : (
                                  <CheckCircle2 size={12} />
                                )}
                                {paraStatus.label}
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-slate-700 flex items-center gap-1.5">
                            <Calendar size={13} className="text-mint-600 shrink-0" />
                            <span>
                              นัดครั้งต่อไป:{" "}
                              <strong className="tabular-nums">
                                {pet.nextParasiteDate || "ยังไม่มีกำหนดนัด"}
                              </strong>
                            </span>
                          </div>

                          {pet.parasites.length > 0 ? (
                            <div className="space-y-1.5 pt-2 border-t border-mint-100/80 max-h-40 overflow-y-auto">
                              {pet.parasites.map((p: any) => (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-mint-100/60"
                                >
                                  <span className="font-semibold text-slate-800 truncate">
                                    {p.preventionName || "กำจัดปรสิต/เห็บหมัด"}
                                  </span>
                                  <span className="text-[11px] text-slate-500 tabular-nums shrink-0 ml-2">
                                    {p.date || "-"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400">
                              ยังไม่มีประวัติการกำจัดเห็บหมัด/ปรสิต
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
