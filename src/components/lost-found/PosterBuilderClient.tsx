"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { addDoc, collection } from "firebase/firestore";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  ArrowLeft,
  Download,
  Upload,
  MapPin,
  Phone,
  Calendar,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  PawPrint,
  Cat,
  Dog,
  Bird,
  Gift,
  Share2,
  ArrowRight,
  Image as ImageIcon,
  Navigation,
  ExternalLink,
  Copy,
  X,
  Map as MapIcon,
} from "lucide-react";
import { db, auth } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import { recordPosterDownload } from "@/lib/siteAnalytics";
import {
  compressImageFile,
  generateLostFoundPoster,
  formatThaiDate,
  type LostFoundPost,
} from "@/lib/lostFoundUtils";

const LostFoundMap = dynamic(() => import("@/components/lost-found/LostFoundMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-56 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      กำลังโหลดแผนที่...
    </div>
  ),
});

async function geocodeThaiLocation(
  locationText: string,
  provinceName: string
): Promise<{ lat: number; lng: number } | null> {
  const queries = [
    locationText.trim() ? `${locationText.trim()} ${provinceName} ประเทศไทย` : null,
    `${provinceName} ประเทศไทย`,
  ].filter(Boolean) as string[];

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=th&q=${encodeURIComponent(q)}`,
        {
          signal: controller.signal,
          headers: { "Accept-Language": "th" },
        }
      );
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const parsedLat = Number(data[0].lat);
        const parsedLng = Number(data[0].lon);
        if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
          return {
            lat: Number(parsedLat.toFixed(6)),
            lng: Number(parsedLng.toFixed(6)),
          };
        }
      }
    } catch {
      // Try next fallback query
    }
  }
  return null;
}

export function PosterBuilderClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<"lost" | "found">("lost");
  const [petName, setPetName] = useState("");
  const [species, setSpecies] = useState<"แมว" | "สุนัข" | "นก" | "อื่นๆ">("แมว");
  const [breed, setBreed] = useState("");
  const [color, setColor] = useState("");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [location, setLocation] = useState("");
  const [eventDate, setEventDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [reward, setReward] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [details, setDetails] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [publishToMap, setPublishToMap] = useState(true);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishingLater, setIsPublishingLater] = useState(false);
  const [publishedPostId, setPublishedPostId] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setCurrentUser(u));
    return () => unsub();
  }, []);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      alert("อุปกรณ์นี้ไม่รองรับการดึงพิกัด GPS");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setLocatingGps(false);
      },
      () => {
        alert("ไม่สามารถดึงพิกัด GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง");
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const publishPostToMap = async (): Promise<string | null> => {
    try {
      let finalLat = lat;
      let finalLng = lng;
      if (finalLat === null || finalLng === null) {
        const geo = await geocodeThaiLocation(location, province);
        if (geo) {
          finalLat = geo.lat;
          finalLng = geo.lng;
        }
      }

      let finalImageUrl = "";
      if (photoFile) {
        const compressed = await compressImageFile(photoFile, 960, 0.78);
        finalImageUrl = await uploadImage(
          compressed,
          `lost_found/${Date.now()}_${compressed.name}`
        );
      }
      const nowIso = new Date().toISOString();
      const docRef = await addDoc(collection(db, "lost_found_posts"), {
        type,
        status: "active",
        petName: petName.trim(),
        species,
        breed: breed.trim(),
        color: color.trim(),
        gender: "ไม่ทราบ",
        province,
        area: "",
        location: location.trim(),
        lat: finalLat,
        lng: finalLng,
        eventDate,
        details: details.trim(),
        reward: type === "lost" ? reward.trim() : "",
        contactName: contactName.trim() || "ผู้แจ้ง",
        contactPhone: contactPhone.trim(),
        imageUrl: finalImageUrl,
        authorUid: currentUser?.uid || "",
        source: "poster_builder",
        sightingsCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      await fetch("/api/lost-found?fresh=1").catch(() => null);
      return docRef.id;
    } catch (err) {
      console.error("Publish from poster error:", err);
      return null;
    }
  };

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || !contactPhone.trim()) {
      alert("กรุณาระบุสถานที่ที่หาย/พบ และเบอร์โทรศัพท์ติดต่อครับ");
      return;
    }

    setIsGenerating(true);
    setPublishedPostId(null);
    setCopiedLink(false);
    try {
      // Publish first when enabled so the QR code on the poster links directly to the live post
      let createdPostId: string | null = null;
      if (publishToMap) {
        createdPostId = await publishPostToMap();
        if (createdPostId) setPublishedPostId(createdPostId);
      }

      const mockPost: LostFoundPost = {
        id: createdPostId || `poster-${Date.now()}`,
        type,
        status: "active",
        petName: petName.trim() || (type === "lost" ? `${species}หาย` : `พบ${species}หลง`),
        species,
        breed: breed.trim(),
        color: color.trim(),
        gender: "ไม่ระบุ",
        province,
        area: "",
        location: location.trim(),
        eventDate,
        details: details.trim(),
        reward: type === "lost" ? reward.trim() : "",
        contactName: contactName.trim() || "เจ้าของสัตว์เลี้ยง",
        contactPhone: contactPhone.trim(),
        imageUrl: photoDataUrl,
        createdAt: new Date().toISOString(),
      };

      // Download poster (with scannable QR code) & track analytics
      await generateLostFoundPoster(mockPost);
      recordPosterDownload().catch(() => null);

      setShowSuccessModal(true);
    } catch (err) {
      console.error("Generate poster error:", err);
      alert("ไม่สามารถสร้างรูปโปสเตอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublishFromModal = async () => {
    setIsPublishingLater(true);
    const newId = await publishPostToMap();
    if (newId) {
      setPublishedPostId(newId);
    } else {
      alert("ไม่สามารถลงประกาศได้ กรุณาลองใหม่อีกครั้ง");
    }
    setIsPublishingLater(false);
  };

  const handleCopyPostLink = async () => {
    if (!publishedPostId) return;
    const url = `${window.location.origin}/find/${publishedPostId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      prompt("คัดลอกลิงก์ประกาศ:", url);
    }
  };

  const isLost = type === "lost";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111827]">
      {/* Sticky IG-clean Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/find"
              className="p-2 -ml-2 rounded-full text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="กลับไปหน้า SmilePet Find"
            >
              <ArrowLeft size={19} />
            </Link>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#111827] truncate">
                สร้างโปสเตอร์หมาหาย-แมวหาย ฟรี
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                ไม่ต้องล็อกอิน • โหลดแชร์ Facebook / LINE ได้ทันที
              </p>
            </div>
          </div>
          <Link
            href="/find/post"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            ลงประกาศแผนที่
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-8">
        {/* Hero Intro */}
        <section className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-50 border border-mint-200 text-mint-700 text-xs font-semibold">
            <Sparkles size={13} /> ฟรี 100% • ไม่ต้องสมัครสมาชิก • ไม่มีลายน้ำบังรูป
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
            สร้างโปสเตอร์หมาหาย แมวหาย อัตโนมัติ
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            กรอกข้อมูลน้องแล้วกดดาวน์โหลดเป็นรูปป้ายประกาศขนาดมาตรฐาน (1080×1350px)
            รองรับทั้งรูปแนวตั้งและแนวนอน พร้อมเบอร์โทรและจุดที่หาย เหมาะสำหรับแชร์ Facebook,
            LINE หรือสั่งปริ้นท์ติดเสาไฟได้ทันที
          </p>
        </section>

        {/* Builder Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <form
            onSubmit={handleDownload}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
          >
            {/* Type Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setType("lost")}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  isLost
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <AlertCircle size={15} /> โปสเตอร์สัตว์หาย
              </button>
              <button
                type="button"
                onClick={() => setType("found")}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  !isLost
                    ? "bg-mint-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <PawPrint size={15} /> โปสเตอร์พบสัตว์หลง
              </button>
            </div>

            {/* Photo Upload */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                1. รูปถ่ายน้อง (แนะนำรูปเห็นหน้าและสีขนชัดเจน)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-slate-200 hover:border-mint-400 bg-slate-50/70 hover:bg-mint-50/40 p-4 transition-colors flex items-center justify-center gap-3"
              >
                {photoDataUrl ? (
                  <>
                    <img
                      src={photoDataUrl}
                      alt="ตัวอย่างรูปสัตว์เลี้ยง"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div className="text-left">
                      <p className="text-sm font-bold text-slate-900">เลือกรูปแล้ว</p>
                      <p className="text-xs text-mint-700 font-semibold">
                        แตะเพื่อเปลี่ยนรูปใหม่
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="py-3 text-center space-y-1">
                    <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center mx-auto text-slate-600">
                      <Upload size={18} />
                    </div>
                    <p className="text-sm font-bold text-slate-800">
                      แตะเพื่อเลือกรูปน้องจากเครื่อง
                    </p>
                    <p className="text-xs text-slate-500">
                      รองรับรูปแนวตั้งและแนวนอน (ไม่ส่งรูปขึ้นเซิร์ฟเวอร์)
                    </p>
                  </div>
                )}
              </button>
            </div>

            {/* Species Pills */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                2. ชนิดสัตว์เลี้ยง
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: "แมว", icon: Cat },
                    { id: "สุนัข", icon: Dog },
                    { id: "นก", icon: Bird },
                    { id: "อื่นๆ", icon: PawPrint },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = species === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSpecies(item.id)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                        active
                          ? "bg-[#111827] text-white border-[#111827]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <Icon size={14} /> {item.id}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pet Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อน้อง
                </label>
                <input
                  type="text"
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  placeholder="เช่น ถุงทอง, มะลิ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สายพันธุ์
                </label>
                <input
                  type="text"
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  placeholder="เช่น สกอตติช, พุดเดิ้ล"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สีขน / ปลอกคอ
                </label>
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="เช่น ส้มขาว ปลอกคอแดง"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
            </div>

            {/* Location & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  จังหวัด <span className="text-rose-500">*</span>
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-mint-500"
                >
                  {THAI_PROVINCES.map((pv) => (
                    <option key={pv} value={pv}>
                      {pv}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  วันที่{isLost ? "หาย" : "พบ"}
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                จุดที่{isLost ? "หายล่าสุด" : "พบเห็น"} (ซอย / หมู่บ้าน / แลนด์มาร์ก){" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="เช่น หน้าตลาดต้นสน ซอย 3 อ.เมือง"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
              />
            </div>

            {/* Contact & Reward */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทรติดต่อ (ตัวใหญ่บนป้าย) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อผู้ติดต่อ
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="เช่น คุณเมย์"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
            </div>

            {isLost && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สินน้ำใจ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  placeholder="เช่น 2,000 บาท"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                จุดสังเกตเพิ่มเติม (เช่น น้องขี้ตกใจ ห้ามไล่จับ)
              </label>
              <textarea
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="เช่น หางกุด ใส่ปลอกคอสีแดง น้องกลัวคนแปลกหน้า พบเห็นกรุณาโทรแจ้งทันที"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-mint-500 resize-none"
              />
            </div>

            {/* 1-Click Publish to Map Option */}
            <div className="rounded-2xl border border-mint-200 bg-mint-50/60 p-4 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishToMap}
                  onChange={(e) => setPublishToMap(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-mint-600 cursor-pointer shrink-0"
                />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">
                    ลงประกาศบนแผนที่ SmilePet Find 77 จังหวัดฟรีด้วย (แนะนำ)
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    ช่วยให้คนในพื้นที่ จ.{province} ค้นเจอประกาศและส่งเบาะแสกลับมาหาคุณได้ทันที (เอาติ๊กออกได้หากต้องการแค่รูปโปสเตอร์)
                  </p>
                </div>
              </label>

              {publishToMap && (
                <div className="pl-6 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleUseGps}
                      disabled={locatingGps}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-mint-50 border border-mint-200 text-[11px] font-bold text-mint-800 transition-colors"
                    >
                      <Navigation size={12} />
                      {locatingGps
                        ? "กำลังดึงพิกัด..."
                        : lat && lng
                          ? `ปักหมุดแล้ว (${lat.toFixed(4)}, ${lng.toFixed(4)})`
                          : "ใช้พิกัด GPS ปัจจุบัน"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMapPicker((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition-colors ${
                        showMapPicker
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      <MapIcon size={12} />
                      {showMapPicker ? "ซ่อนแผนที่" : "จิ้มปักหมุดบนแผนที่"}
                    </button>
                    {lat && lng && (
                      <button
                        type="button"
                        onClick={() => {
                          setLat(null);
                          setLng(null);
                        }}
                        className="text-[11px] text-slate-500 hover:text-rose-600 font-semibold"
                      >
                        ล้างพิกัด
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    * หากไม่ได้ปักหมุดเอง ระบบจะแปลงพิกัดจาก &ldquo;สถานที่ + จ.{province}&rdquo; ลงแผนที่ให้อัตโนมัติ
                  </p>
                  {showMapPicker && (
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                      <LostFoundMap
                        mode="picker"
                        lat={lat}
                        lng={lng}
                        onPick={(pickedLat, pickedLng) => {
                          setLat(Number(pickedLat.toFixed(6)));
                          setLng(Number(pickedLng.toFixed(6)));
                        }}
                        heightClass="h-56"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isGenerating}
              className={`w-full py-3.5 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-sm ${
                isLost
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-mint-600 hover:bg-mint-700"
              }`}
            >
              <Download size={18} />
              {isGenerating
                ? publishToMap
                  ? "กำลังสร้างโปสเตอร์และลงแผนที่..."
                  : "กำลังสร้างรูปโปสเตอร์..."
                : publishToMap
                  ? "สร้างโปสเตอร์ + ลงประกาศแผนที่ฟรี"
                  : "ดาวน์โหลดรูป Poster (1080×1350px) ฟรี"}
            </button>
          </form>

          {/* Live Preview Column */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
              <div
                className={`px-4 py-3 text-center text-white ${
                  isLost
                    ? "bg-gradient-to-r from-rose-500 to-rose-700"
                    : "bg-gradient-to-r from-mint-500 to-emerald-700"
                }`}
              >
                <p className="text-base font-extrabold tracking-tight">
                  {isLost ? "ประกาศตามหาสัตว์เลี้ยงหาย" : "ประกาศพบสัตว์เลี้ยงพลัดหลง"}
                </p>
                <p className="text-[11px] text-white/90">
                  SmilePet Find • 77 จังหวัดทั่วไทย
                </p>
              </div>

              <div className="p-4 space-y-3">
                {/* Photo Preview */}
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 flex items-center justify-center">
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="ตัวอย่างโปสเตอร์"
                      className="w-full h-full object-contain bg-slate-900/5"
                    />
                  ) : (
                    <div className="text-center text-slate-400 space-y-1.5 px-4">
                      <ImageIcon size={28} className="mx-auto opacity-60" />
                      <p className="text-xs font-medium">
                        ตัวอย่างรูปน้องจะแสดงตรงนี้
                      </p>
                    </div>
                  )}
                  {isLost && reward.trim() && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm">
                      <Gift size={12} /> สินน้ำใจ {reward.trim()}
                    </span>
                  )}
                </div>

                {/* Details Preview */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-extrabold text-[#111827] truncate">
                      {petName.trim() || (isLost ? "ชื่อน้อง..." : `พบ${species}พลัดหลง`)}
                    </p>
                    <span className="shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {species}
                    </span>
                  </div>
                  {(breed.trim() || color.trim()) && (
                    <p className="text-xs text-slate-600">
                      {[breed.trim(), color.trim()].filter(Boolean).join(" • ")}
                    </p>
                  )}
                  <div className="pt-1 space-y-1 text-xs text-slate-700">
                    <p className="flex items-start gap-1.5">
                      <MapPin size={14} className="text-mint-600 shrink-0 mt-0.5" />
                      <span>
                        จ.{province}
                        {location.trim() ? ` — ${location.trim()}` : " — ระบุจุดที่หาย/พบ"}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar size={14} className="text-slate-400 shrink-0" />
                      <span>
                        วันที่{isLost ? "หาย" : "พบ"}: {formatThaiDate(eventDate)}
                      </span>
                    </p>
                  </div>
                  {details.trim() && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      {details.trim()}
                    </p>
                  )}
                </div>

                {/* Phone Callout */}
                <div
                  className={`rounded-xl p-3 text-center ${
                    isLost
                      ? "bg-rose-50 border border-rose-200 text-rose-800"
                      : "bg-mint-50 border border-mint-200 text-mint-800"
                  }`}
                >
                  <p className="text-[11px] font-semibold">
                    พบเห็นกรุณาติดต่อ {contactName.trim() || "เจ้าของ"}
                  </p>
                  <p className="text-lg font-extrabold tracking-wide inline-flex items-center gap-1.5 mt-0.5">
                    <Phone size={16} />
                    {contactPhone.trim() || "08X-XXX-XXXX"}
                  </p>
                </div>
              </div>
            </div>

            {/* Funnel to Map Posting */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111827]">
                  อยากให้คนในพื้นที่ช่วยดูบนแผนที่ด้วยไหม?
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  ลงประกาศปักหมุด GPS บน SmilePet Find ฟรี 77 จังหวัด
                </p>
              </div>
              <Link
                href="/find/post"
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold transition-colors"
              >
                ลงประกาศ <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>

        {/* SEO Helpful Tips & FAQ */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2.5">
            <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
              <Share2 size={16} className="text-mint-600" />
              ทริคทำป้ายหมาหาย-แมวหายให้คนช่วยหาเจอไว
            </h2>
            <ul className="text-xs sm:text-sm text-slate-600 space-y-1.5 list-disc pl-5 leading-relaxed">
              <li>ใช้รูปถ่ายที่เห็นหน้าและสีขน/ตำหนิชัดเจนที่สุด (รูปแนวตั้งระบบจะจัดวางให้ไม่โดนตัดหัว)</li>
              <li>ระบุจุดสังเกตสำคัญ เช่น ใส่ปลอกคอสีอะไร หางกุด หรือมีแผลเป็น</li>
              <li>หากน้องขี้ตกใจ ควรเขียนว่า &ldquo;ห้ามไล่จับ ให้โทรแจ้งทันที&rdquo; เพื่อไม่ให้น้องวิ่งเตลิด</li>
              <li>โหลดรูปแล้วแชร์เข้ากลุ่ม Facebook ประจำจังหวัด/อำเภอ และกลุ่มไลน์หมู่บ้านทันที</li>
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2.5">
            <h2 className="text-base font-bold text-[#111827]">
              คำถามที่พบบ่อย (FAQ)
            </h2>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-600">
              <div>
                <p className="font-bold text-slate-900">สร้างโปสเตอร์หมาหาย-แมวหาย เสียค่าใช้จ่ายไหม?</p>
                <p>ฟรี 100% ไม่ต้องสมัครสมาชิก ไม่ต้องล็อกอิน และสร้างได้ไม่จำกัดจำนวนครั้ง</p>
              </div>
              <div>
                <p className="font-bold text-slate-900">ไฟล์ภาพที่ได้เอาไปปริ้นท์ติดเสาไฟได้ไหม?</p>
                <p>ได้ครับ ระบบสร้างไฟล์ PNG ความละเอียดสูง (1080×1350px) ชัดเจนทั้งแชร์ออนไลน์และสั่งพิมพ์กระดาษ A4</p>
              </div>
              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  href="/find/guide/lost-cat"
                  className="text-xs font-semibold text-mint-700 hover:underline"
                >
                  อ่านคู่มือตามหาแมวหาย 24 ชม.แรก →
                </Link>
                <Link
                  href="/find/guide/lost-dog"
                  className="text-xs font-semibold text-mint-700 hover:underline"
                >
                  อ่านคู่มือตามหาหมาหาย 24 ชม.แรก →
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Post-Download Success & Map Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl relative">
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="ปิดหน้าต่าง"
            >
              <X size={18} />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-mint-100 text-mint-700 flex items-center justify-center">
              <CheckCircle2 size={26} />
            </div>

            {publishedPostId ? (
              <div className="space-y-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    ดาวน์โหลดโปสเตอร์ + ลงแผนที่แล้ว!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    ประกาศของคุณขึ้นแสดงบนแผนที่ SmilePet Find (จ.{province}) เรียบร้อยแล้ว
                    สามารถแชร์ลิงก์หน้าประกาศคู่กับรูปโปสเตอร์ให้คนช่วยแจ้งเบาะแสได้เลยครับ
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    href={`/find/${publishedPostId}`}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={15} /> เปิดดูหน้าประกาศของคุณ
                  </Link>
                  <button
                    type="button"
                    onClick={handleCopyPostLink}
                    className="w-full py-2.5 rounded-xl bg-mint-50 hover:bg-mint-100 border border-mint-200 text-mint-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} />
                    {copiedLink ? "คัดลอกลิงก์แล้ว!" : "คัดลอกลิงก์ประกาศแชร์ Facebook / LINE"}
                  </button>
                  <Link
                    href={`/find/post?edit=${publishedPostId}`}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <MapPin size={14} /> ปักหมุดแผนที่ให้ละเอียดขึ้น / แก้ไขข้อมูล
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    ดาวน์โหลดรูปโปสเตอร์เรียบร้อยแล้ว!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    อยากนำข้อมูลนี้ลงประกาศบนแผนที่ <strong>SmilePet Find 77 จังหวัด</strong> ฟรีด้วยไหมครับ?
                    ไม่ต้องกรอกข้อมูลซ้ำ แค่กดปุ่มเดียวคนในพื้นที่ จ.{province} ก็จะช่วยตามหาและแจ้งเบาะแสได้ทันที
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handlePublishFromModal}
                    disabled={isPublishingLater}
                    className="w-full py-3 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <MapPin size={15} />
                    {isPublishingLater ? "กำลังลงประกาศบนแผนที่..." : "ลงประกาศบนแผนที่ฟรีเลย (1 คลิก)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSuccessModal(false)}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    ไว้ทีหลัง (ใช้เฉพาะรูปโปสเตอร์)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
