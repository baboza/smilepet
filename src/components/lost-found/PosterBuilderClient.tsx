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
  Scissors,
  Palette,
  Smartphone,
  Printer,
  ChevronDown,
  Eye,
  Edit3,
} from "lucide-react";
import { db, auth } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import { recordPosterDownload } from "@/lib/siteAnalytics";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import {
  compressImageFile,
  generateLostFoundPoster,
  formatThaiDate,
  parseLostFoundText,
  buildLostFoundShareCaption,
  type LostFoundPost,
  type PosterFormat,
  type PosterTheme,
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

export function PosterBuilderClient({
  defaultSpecies = "แมว",
  mode = "all",
}: {
  defaultSpecies?: "แมว" | "สุนัข" | "นก" | "อื่นๆ";
  mode?: "all" | "cat";
} = {}) {
  const isCatMode = mode === "cat";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [mobileTab, setMobileTab] = useState<"form" | "preview">("form");
  const [seoOpen, setSeoOpen] = useState(false);
  const [type, setType] = useState<"lost" | "found">("lost");
  const [petName, setPetName] = useState("");
  const [species, setSpecies] = useState<"แมว" | "สุนัข" | "นก" | "อื่นๆ">(defaultSpecies);
  const [breed, setBreed] = useState("");
  const [color, setColor] = useState("");
  const [gender, setGender] = useState<"ไม่ทราบ" | "ผู้" | "เมีย">("ไม่ทราบ");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [location, setLocation] = useState("");
  const [eventDate, setEventDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [reward, setReward] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<{ file: File; dataUrl: string }[]>([]);
  const [primaryPhotoIdx, setPrimaryPhotoIdx] = useState(0);
  const photoDataUrl = photos[primaryPhotoIdx]?.dataUrl || photos[0]?.dataUrl || "";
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
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState("");
  const [smartPasteStatus, setSmartPasteStatus] = useState<string | null>(null);
  const [posterFormat, setPosterFormat] = useState<PosterFormat>("social");
  const [posterTheme, setPosterTheme] = useState<PosterTheme>("urgent");
  const [lastPosterFile, setLastPosterFile] = useState<File | null>(null);
  const [lastPosterPreviewUrl, setLastPosterPreviewUrl] = useState<string | null>(null);
  const [previewQrUrl, setPreviewQrUrl] = useState<string>("");

  useEffect(() => {
    return () => {
      if (lastPosterPreviewUrl) {
        URL.revokeObjectURL(lastPosterPreviewUrl);
      }
    };
  }, [lastPosterPreviewUrl]);

  useEffect(() => {
    let active = true;
    const targetUrl = publishedPostId
      ? `https://smilepet.site/find/${publishedPostId}`
      : "https://smilepet.site/find";
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(targetUrl, {
          width: 160,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#09090b", light: "#ffffff" },
        })
      )
      .then((url) => {
        if (active) setPreviewQrUrl(url);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [publishedPostId]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setCurrentUser(u));
    return () => unsub();
  }, []);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const remaining = Math.max(0, 3 - photos.length);
    const toAdd = selected.slice(0, remaining);
    if (toAdd.length === 0) {
      alert("อัปโหลดได้สูงสุด 3 รูปครับ (ลบรูปเดิมก่อนหากต้องการเปลี่ยน)");
      return;
    }

    toAdd.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const dataUrl = reader.result;
          setPhotos((prev) => (prev.length < 3 ? [...prev, { file, dataUrl }] : prev));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleRemovePhoto = (idx: number) => {
    setPhotos((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (primaryPhotoIdx >= next.length) {
        setPrimaryPhotoIdx(Math.max(0, next.length - 1));
      }
      return next;
    });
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

      // Reorder so primary poster photo is first in imageUrls
      const orderedPhotos =
        photos.length > 0
          ? [
              photos[primaryPhotoIdx] || photos[0],
              ...photos.filter((_, i) => i !== (photos[primaryPhotoIdx] ? primaryPhotoIdx : 0)),
            ]
          : [];

      const uploadedUrls: string[] = [];
      for (const item of orderedPhotos) {
        const compressed = await compressImageFile(item.file, 960, 0.78);
        const url = await uploadImage(
          compressed,
          `lost_found/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${compressed.name}`
        );
        uploadedUrls.push(url);
      }
      const finalImageUrl = uploadedUrls[0] || "";
      const nowIso = new Date().toISOString();
      const docRef = await addDoc(collection(db, "lost_found_posts"), {
        type,
        status: "active",
        petName: petName.trim(),
        species,
        breed: breed.trim(),
        color: color.trim(),
        gender,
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
        imageUrls: uploadedUrls,
        authorUid: currentUser?.uid || "",
        source: "poster_builder",
        sightingsCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      await fetch("/api/lost-found?fresh=1").catch(() => null);
      fetch("/api/lost-found/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "new_post", postId: docRef.id }),
      }).catch(() => null);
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
        gender,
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

      // Download poster (with scannable QR code, chosen theme & format) & track analytics
      const exportedFile = await generateLostFoundPoster(mockPost, {
        format: posterFormat,
        theme: posterTheme,
      });
      setLastPosterFile(exportedFile);
      if (exportedFile) {
        const nextPreviewUrl = URL.createObjectURL(exportedFile);
        setLastPosterPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextPreviewUrl;
        });
      }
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

  const handleCopyShareCaption = async () => {
    const caption = buildLostFoundShareCaption({
      type,
      petName: petName.trim(),
      species,
      breed,
      color,
      gender,
      province,
      location,
      eventDate,
      reward,
      contactPhone,
      details,
      postId: publishedPostId,
    });
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      prompt("คัดลอกแคปชั่นสำหรับโพสต์ Facebook / LINE:", caption);
    }
  };

  const applySmartPaste = (raw: string) => {
    const parsed = parseLostFoundText(raw);
    const filled: string[] = [];
    if (parsed.type) {
      setType(parsed.type);
      filled.push("ประเภท");
    }
    if (parsed.species) {
      setSpecies(parsed.species);
      filled.push("ชนิดสัตว์");
    }
    if (parsed.gender) {
      setGender(parsed.gender);
      filled.push("เพศ");
    }
    if (parsed.petName) {
      setPetName(parsed.petName);
      filled.push("ชื่อ");
    }
    if (parsed.province) {
      setProvince(parsed.province);
      filled.push("จังหวัด");
    }
    if (parsed.location) {
      setLocation(parsed.location);
      filled.push("พิกัด");
    }
    if (parsed.contactPhone) {
      setContactPhone(parsed.contactPhone);
      filled.push("เบอร์โทร");
    }
    if (parsed.reward) {
      setReward(parsed.reward);
      filled.push("สินน้ำใจ");
    }
    if (parsed.details) {
      setDetails(parsed.details);
      filled.push("จุดสังเกต");
    }
    setSmartPasteStatus(
      filled.length > 0
        ? `ดึงข้อมูลอัตโนมัติแล้ว (${filled.join(", ")}) — ตรวจสอบความถูกต้องและแนบรูปได้เลยครับ`
        : "ไม่พบข้อมูลที่ดึงได้ ลองพิมพ์เพิ่มชื่อ/จังหวัด/เบอร์โทร แล้วกดอีกครั้งครับ"
    );
  };

  const handleSharePosterFile = async () => {
    const shareTitle = `${isLost ? "ตามหาสัตว์เลี้ยงหาย" : "พบสัตว์เลี้ยงพลัดหลง"}: ${petName.trim() || species} จ.${province}`;
    const shareUrl = publishedPostId
      ? `${window.location.origin}/find/${publishedPostId}`
      : `${window.location.origin}/find`;
    const shareText = `${shareTitle} — ${location.trim()} โทร ${contactPhone.trim()}\n${shareUrl}`;

    if (
      lastPosterFile &&
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [lastPosterFile] })
    ) {
      try {
        await navigator.share({
          files: [lastPosterFile],
          title: shareTitle,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share failed
      }
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled
      }
    }

    alert("รูปโปสเตอร์ถูกบันทึกไว้ในเครื่องแล้ว สามารถนำไปโพสต์ใน Facebook หรือ LINE ได้เลยครับ");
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
                สร้างโปสเตอร์สัตว์หาย
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                โดย คลินิกสมายล์เพ็ทรักษาสัตว์
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PwaInstallButton />
            <Link
              href="/find"
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              แผนที่สัตว์หาย
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-4 sm:py-8 space-y-4 sm:space-y-8">
        {/* Hero Intro */}
        <section className="text-center max-w-2xl mx-auto">
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
            {isCatMode
              ? "สร้างโปสเตอร์แมวหาย ฟรี — ทำป้าย & ใบปลิวแมวหาย A4"
              : "สร้างโปสเตอร์หมาหาย แมวหาย อัตโนมัติ"}
          </h1>
        </section>

        {/* Mobile Sticky Tab Switcher */}
        <div className="lg:hidden sticky top-14 z-20 -mx-4 px-4 py-2 bg-[#FAFAFA]/95 backdrop-blur-md border-b border-slate-200/70">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/75">
            <button
              type="button"
              onClick={() => setMobileTab("form")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                mobileTab === "form"
                  ? "bg-white text-[#111827] shadow-sm"
                  : "text-slate-600 hover:text-[#111827]"
              }`}
            >
              <Edit3 size={14} />
              กรอกข้อมูล
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                mobileTab === "preview"
                  ? "bg-white text-[#111827] shadow-sm"
                  : "text-slate-600 hover:text-[#111827]"
              }`}
            >
              <Eye size={14} />
              ดูตัวอย่างโปสเตอร์
            </button>
          </div>
        </div>

        {/* Builder Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <form
            ref={formRef}
            onSubmit={handleDownload}
            className={`${mobileTab === "form" ? "block" : "hidden lg:block"} lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 space-y-5`}
          >
            {/* Type Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setType("lost");
                  if (posterTheme === "mint") setPosterTheme("urgent");
                }}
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
                onClick={() => {
                  setType("found");
                  if (posterTheme === "urgent") setPosterTheme("mint");
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  !isLost
                    ? "bg-mint-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <PawPrint size={15} /> โปสเตอร์ตามหาเจ้าของ
              </button>
            </div>

            {/* Smart Paste Bar (1-Click Auto-Fill from Facebook/LINE Text) */}
            <div className="rounded-xl border border-mint-200/80 bg-mint-50/50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSmartPasteOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-mint-800 text-left"
                >
                  <Sparkles size={14} className="text-mint-600 shrink-0" />
                  <span>มีข้อความที่พิมพ์ไว้แล้ว? วางแล้วให้ระบบกรอกฟอร์มให้ใน 1 วิ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSmartPasteOpen((v) => !v)}
                  className="shrink-0 text-[11px] font-bold text-mint-700 hover:underline"
                >
                  {smartPasteOpen ? "ซ่อน" : "วางข้อความ"}
                </button>
              </div>
              {smartPasteOpen && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={3}
                    value={smartPasteText}
                    onChange={(e) => setSmartPasteText(e.target.value)}
                    placeholder="เช่น น้องมีตังค์ แมวส้มหายแถวตลาดต้นสน จ.มหาสารคาม มีสินน้ำใจ 2,000 บาท โทร 089-123-4567"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const demo =
                          "น้องถุงทอง หมาโกลเด้นผสม เพศผู้ ใส่ปลอกคอสีแดง หายแถวตลาดต้นสน จ.มหาสารคาม น้องขี้ตกใจ มีสินน้ำใจ 2,000 บาท โทร 089-123-4567";
                        setSmartPasteText(demo);
                        applySmartPaste(demo);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline"
                    >
                      ลองข้อความตัวอย่าง
                    </button>
                    <button
                      type="button"
                      disabled={!smartPasteText.trim()}
                      onClick={() => applySmartPaste(smartPasteText)}
                      className="px-3.5 py-1.5 rounded-lg bg-mint-600 hover:bg-mint-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                    >
                      ดึงข้อมูลกรอกอัตโนมัติ
                    </button>
                  </div>
                  {smartPasteStatus && (
                    <p className="text-[11px] font-medium text-mint-800 bg-white rounded-lg px-2.5 py-1.5 border border-mint-200/70">
                      {smartPasteStatus}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Format & Theme Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Printer size={12} /> ขนาด / รูปแบบป้าย
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPosterFormat("social")}
                    className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                      posterFormat === "social"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Smartphone size={12} /> โซเชียล 4:5
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosterFormat("a4_tearoff")}
                    className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                      posterFormat === "a4_tearoff"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Scissors size={12} /> A4 ฉีกเบอร์
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Palette size={12} /> ธีมสีโปสเตอร์
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "urgent", label: "แดงด่วน", dot: "bg-rose-600" },
                      { id: "yellow", label: "เหลือง-ดำ", dot: "bg-yellow-400 border border-slate-900" },
                      { id: "mint", label: "มิ้นต์คลีน", dot: "bg-mint-600" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPosterTheme(t.id)}
                      className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        posterTheme === t.id
                          ? "bg-white text-slate-900 border-slate-900 ring-1 ring-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.dot}`} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Multi-Photo Upload (Up to 3 Photos) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-700">
                  1. รูปถ่ายน้อง (ใส่ได้สูงสุด 3 รูป • รูปหลักแสดงบนโปสเตอร์)
                </label>
                <span className="text-[11px] font-semibold text-slate-400">
                  {photos.length}/3 รูป
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoChange}
                className="hidden"
              />

              {photos.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2.5">
                    {photos.map((p, idx) => {
                      const isPrimary = idx === primaryPhotoIdx;
                      return (
                        <div
                          key={idx}
                          className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                            isPrimary
                              ? "border-mint-600 ring-2 ring-mint-500/20"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setPrimaryPhotoIdx(idx)}
                            className="w-full h-full block"
                            title="ตั้งเป็นรูปหลักบนโปสเตอร์"
                          >
                            <img
                              src={p.dataUrl}
                              alt={`รูปน้อง ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          {isPrimary ? (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-mint-600 text-white text-[9px] font-bold">
                              รูปหลักโปสเตอร์
                            </span>
                          ) : (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-semibold">
                              รูปเพิ่มเติม #{idx + 1}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            aria-label="ลบรูปนี้"
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      );
                    })}

                    {photos.length < 3 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-slate-200 hover:border-mint-400 bg-slate-50/70 hover:bg-mint-50/40 flex flex-col items-center justify-center gap-1 text-slate-500 transition-colors"
                      >
                        <Upload size={18} />
                        <span className="text-[11px] font-bold">เพิ่มรูป</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    * แตะที่รูปเพื่อสลับเป็น <strong>รูปหลักบนโปสเตอร์</strong> (รูปที่เหลือจะแสดงในหน้าประกาศบนแผนที่ให้คนดูหลายมุม)
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-slate-200 hover:border-mint-400 bg-slate-50/70 hover:bg-mint-50/40 p-4 transition-colors flex items-center justify-center gap-3"
                >
                  <div className="py-3 text-center space-y-1">
                    <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center mx-auto text-slate-600">
                      <Upload size={18} />
                    </div>
                    <p className="text-sm font-bold text-slate-800">
                      แตะเพื่อเลือกรูปน้อง (ได้สูงสุด 3 รูป)
                    </p>
                    <p className="text-xs text-slate-500">
                      รูปที่ 1 ขึ้นโปสเตอร์ • รูปที่ 2–3 แสดงมุมเพิ่มเติมในหน้าประกาศแผนที่
                    </p>
                  </div>
                </button>
              )}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  เพศ
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-mint-500"
                >
                  <option value="ไม่ทราบ">ไม่ทราบ / ไม่ระบุ</option>
                  <option value="ผู้">เพศผู้</option>
                  <option value="เมีย">เพศเมีย</option>
                </select>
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

          {/* Live Preview Column — Iconic Flat Graphic Style */}
          <div className={`${mobileTab === "preview" ? "block" : "hidden lg:block"} lg:col-span-5 lg:sticky lg:top-20 space-y-4`}>
            <div
              className={`rounded-2xl overflow-hidden shadow-md border border-slate-300/80 ${
                posterTheme === "yellow"
                  ? "bg-[#fef08a]"
                  : posterTheme === "mint"
                    ? "bg-[#eef2f1]"
                    : "bg-[#e5e7eb]"
              }`}
            >
              {/* Giant Top Headline */}
              <div className="pt-4 pb-2 px-4 text-center">
                <p
                  className={`text-4xl sm:text-5xl font-black tracking-tight leading-none ${
                    posterTheme === "yellow"
                      ? "text-slate-950"
                      : posterTheme === "mint"
                        ? "text-emerald-800"
                        : "text-slate-600"
                  }`}
                >
                  {isLost
                    ? species === "แมว"
                      ? "แมวหาย"
                      : species === "สุนัข"
                        ? "หมาหาย"
                        : species === "นก"
                          ? "นกหาย"
                          : "สัตว์เลี้ยงหาย"
                    : "ตามหาเจ้าของ"}
                </p>
              </div>

              {/* Clean Rectangular Photo + Speech Bubble + Tilted Red Ribbon */}
              <div className="px-5 pt-2 pb-4">
                <div className="relative">
                  <div className="aspect-[4/3] w-full bg-slate-300 overflow-hidden flex items-center justify-center relative">
                    {photoDataUrl ? (
                      <img
                        src={photoDataUrl}
                        alt="ตัวอย่างโปสเตอร์"
                        className="w-full h-full object-contain bg-slate-900/10"
                      />
                    ) : (
                      <>
                        <img
                          src={
                            species === "แมว"
                              ? "/images/sample-cat-photo.jpg"
                              : species === "สุนัข"
                                ? "/images/sample-dog-photo.jpg"
                                : species === "นก"
                                  ? "/images/sample-bird-photo.jpg"
                                  : "/images/sample-other-photo.jpg"
                          }
                          alt={
                            species === "แมว"
                              ? "ตัวอย่างรูปโปสเตอร์แมวหาย"
                              : species === "สุนัข"
                                ? "ตัวอย่างรูปโปสเตอร์หมาหาย"
                                : species === "นก"
                                  ? "ตัวอย่างรูปโปสเตอร์นกหาย"
                                  : "ตัวอย่างรูปโปสเตอร์สัตว์เลี้ยงหาย"
                          }
                          className="w-full h-full object-cover opacity-90"
                        />
                        <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-semibold backdrop-blur-sm">
                          รูปตัวอย่าง • อัปโหลดรูปจริงได้
                        </span>
                      </>
                    )}
                  </div>

                  {/* Iconic Yellow Speech Bubble (Top-Right) */}
                  <div
                    className={`absolute -top-4 -right-2 w-24 h-24 rounded-full flex flex-col items-center justify-center text-center p-2 shadow-sm ${
                      posterTheme === "yellow"
                        ? "bg-slate-950 text-yellow-300"
                        : "bg-[#fff176] text-slate-950"
                    }`}
                  >
                    <span className="text-[9px] font-bold leading-none">
                      {isLost ? "น้องชื่อ" : "ประกาศ"}
                    </span>
                    <span className="text-sm font-black leading-tight truncate max-w-full mt-0.5">
                      {petName.trim() || `${species}หลง`}
                    </span>
                    <span className="text-[9px] font-semibold opacity-75">({species})</span>
                    {/* Pointer tail */}
                    <span
                      className={`absolute -bottom-1 left-2 w-4 h-4 rotate-45 ${
                        posterTheme === "yellow" ? "bg-slate-950" : "bg-[#fff176]"
                      }`}
                    />
                  </div>

                  {/* Iconic Tilted Red Ribbon (Bottom-Center) */}
                  <div className="flex justify-center -mt-5 relative z-10">
                    <div
                      className={`-rotate-2 px-5 py-2 font-black text-base tracking-tight shadow-sm ${
                        posterTheme === "mint"
                          ? "bg-emerald-600 text-white"
                          : "bg-[#ef2323] text-white"
                      }`}
                    >
                      {isLost && reward.trim()
                        ? `สินน้ำใจ: ${reward.trim()}`
                        : `จ.${province}`}
                    </div>
                  </div>
                </div>

                {/* Clean Centered Body Text Directly on Canvas */}
                <div className="text-center mt-4 space-y-1.5 px-2 min-w-0">
                  <p className="text-sm font-black text-slate-950">
                    {isLost
                      ? "ช่วยตามหาน้องกลับบ้านด้วยนะครับ!"
                      : "ช่วยแชร์ตามหาเจ้าของน้องด้วยนะครับ!"}
                  </p>
                  <p className="text-xs font-bold text-slate-900 leading-snug break-words line-clamp-2">
                    พิกัดล่าสุด: จ.{province}
                    {location.trim() ? ` • ${location.trim()}` : " • ระบุจุดที่หาย/พบ"}
                  </p>
                  <p className="text-[11px] font-medium text-slate-700 leading-snug break-words whitespace-pre-line line-clamp-3">
                    {[
                      [
                        breed.trim() && `พันธุ์${breed.trim()}`,
                        color.trim() && `สี${color.trim()}`,
                        gender !== "ไม่ทราบ" && `เพศ${gender}`,
                        `วันที่${isLost ? "หาย" : "พบ"} ${formatThaiDate(eventDate)}`,
                      ]
                        .filter(Boolean)
                        .join(" • "),
                      details.trim(),
                    ]
                      .filter(Boolean)
                      .join("\n")}
                  </p>
                </div>
              </div>

              {/* Full-Bleed Vivid Bottom Call Bar + QR */}
              <div
                className={`px-4 py-3 flex items-center justify-between gap-2 ${
                  posterTheme === "yellow"
                    ? "bg-slate-950 text-yellow-300"
                    : posterTheme === "mint"
                      ? "bg-emerald-600 text-white"
                      : "bg-[#ef2323] text-white"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[10px] opacity-90 font-semibold truncate">
                    พบเห็นกรุณาติดต่อ ({contactName.trim() || "เจ้าของ"})
                  </p>
                  <p className="text-xl font-black tracking-wide leading-tight mt-0.5">
                    โทร {contactPhone.trim() || "08X-XXX-XXXX"}
                  </p>
                  <p className="text-[9px] opacity-85 font-semibold">
                    SmilePet Find • smilepet.site/find
                  </p>
                </div>
                <div className="shrink-0 w-12 h-12 bg-white p-0.5 flex items-center justify-center">
                  {previewQrUrl ? (
                    <img
                      src={previewQrUrl}
                      alt="QR Code แจ้งเบาะแส"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[8px] font-black text-slate-950">QR</span>
                  )}
                </div>
              </div>

              {/* A4 Tear-off Strips Preview */}
              {posterFormat === "a4_tearoff" && (
                <div className="px-3 py-2.5 border-t-2 border-dashed border-slate-400/70 space-y-1.5">
                  <p className="text-[10px] text-center text-slate-600 font-semibold flex items-center justify-center gap-1">
                    <Scissors size={11} /> ตัดตามเส้นประ • ฉีกเบอร์โทรติดต่อ (6 ช่องบนไฟล์ A4)
                  </p>
                  <div className="grid grid-cols-6 gap-1">
                    {[...Array(6)].map((_, idx) => (
                      <div
                        key={idx}
                        className="border border-dashed border-slate-400 bg-white px-1 py-2 text-center"
                      >
                        <p className="text-[8px] font-bold text-slate-800 truncate">
                          {petName.trim() || species}
                        </p>
                        <p className="text-[7px] font-extrabold text-red-600 truncate mt-0.5">
                          {(contactPhone.trim() || "08X-XXX").slice(0, 9)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Preview Action Bar */}
            <div className="lg:hidden space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => formRef.current?.requestSubmit()}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-60 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-colors"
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
              <button
                type="button"
                onClick={() => setMobileTab("form")}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors"
              >
                <Edit3 size={14} />
                กลับไปแก้ไขข้อมูล
              </button>
            </div>
          </div>
        </div>

        {/* GEO Answer-First Summary + Comparison Table + How-To + FAQ (Collapsed on Mobile, Open on Desktop) */}
        <details
          open={seoOpen}
          onToggle={(e) => setSeoOpen(e.currentTarget.open)}
          className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
        >
          <summary className="list-none cursor-pointer px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors [&::-webkit-details-marker]:hidden">
            <span>คู่มือวิธีใช้ ขนาดใบปลิว A4 &amp; คำถามที่พบบ่อย (FAQ)</span>
            <ChevronDown
              size={18}
              className="text-slate-400 transition-transform duration-200 group-open:rotate-180 shrink-0"
            />
          </summary>
          <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-slate-100">
            <section className="space-y-4 pt-3">
          {/* Direct Answer Block for Google AI Overview */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#111827]">
              {isCatMode
                ? "สร้างโปสเตอร์แมวหาย ทำใบปลิวแมวหาย ฟรีได้ที่ไหน?"
                : "สร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ฟรีได้ที่ไหน?"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {isCatMode ? (
                <>
                  สามารถสร้างโปสเตอร์แมวหายและใบปลิวตามหาแมวหายได้ฟรี 100% ที่{" "}
                  <strong>SmilePet Find (smilepet.site/find/poster/cat)</strong> พัฒนาโดยคลินิกสมายล์เพ็ทรักษาสัตว์
                  ไม่ต้องสมัครสมาชิกหรือล็อกอิน รองรับรูปแมวแนวตั้งไม่ตัดหน้า เลือกทำใบปลิว A4 มีช่องฉีกเบอร์โทร 6 ช่องสำหรับติดรอบบ้านในรัศมี 50–100 เมตร พร้อม QR Code สแกนแจ้งเบาะแสและปักหมุดแผนที่ 77 จังหวัดทันที
                </>
              ) : (
                <>
                  สามารถสร้างโปสเตอร์หมาหาย แมวหาย และใบปลิวตามหาสัตว์เลี้ยงหายได้ฟรี 100% ที่{" "}
                  <strong>SmilePet Find (smilepet.site/find/poster)</strong> พัฒนาโดยคลินิกสมายล์เพ็ทรักษาสัตว์
                  ไม่ต้องสมัครสมาชิกหรือล็อกอิน รองรับทั้งขนาดโซเชียล 4:5 และใบปลิว A4 พร้อมช่องฉีกเบอร์โทร 6 ช่อง
                  มี QR Code สแกนแจ้งเบาะแสอัตโนมัติ และลงประกาศปักหมุดแผนที่ 77 จังหวัดได้ในคลิกเดียว
                </>
              )}
            </p>

            {/* Sample Poster Gallery for Google Image Pack & Thumbnail */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <figure className="rounded-xl border border-slate-200/80 bg-slate-50 p-2 space-y-1.5">
                <img
                  src="/poster-sample-dog.png"
                  width={1080}
                  height={1350}
                  alt="ตัวอย่างโปสเตอร์หมาหาย ฟรี พร้อมเบอร์โทรและ QR Code แจ้งเบาะแส"
                  className="w-full h-auto rounded-lg border border-slate-200/70"
                />
                <figcaption className="text-[11px] font-semibold text-slate-600 text-center">
                  ตัวอย่างโปสเตอร์หมาหาย (4:5)
                </figcaption>
              </figure>
              <figure className="rounded-xl border border-slate-200/80 bg-slate-50 p-2 space-y-1.5">
                <img
                  src="/poster-sample-cat.png"
                  width={1080}
                  height={1350}
                  alt="ตัวอย่างโปสเตอร์แมวหาย ฟรี ใบปลิวตามหาแมวหายพร้อม QR Code"
                  className="w-full h-auto rounded-lg border border-slate-200/70"
                />
                <figcaption className="text-[11px] font-semibold text-slate-600 text-center">
                  ตัวอย่างโปสเตอร์แมวหาย (4:5)
                </figcaption>
              </figure>
            </div>

            {/* Structured HTML Table for AI Overview & Quick Comparison */}
            <div className="overflow-x-auto pt-1">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                    <th className="py-2.5 px-3 font-bold">รูปแบบโปสเตอร์</th>
                    <th className="py-2.5 px-3 font-bold">ขนาดไฟล์ (PNG)</th>
                    <th className="py-2.5 px-3 font-bold">เหมาะสำหรับ</th>
                    <th className="py-2.5 px-3 font-bold">จุดเด่นพิเศษ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">โปสเตอร์โซเชียล (4:5)</td>
                    <td className="py-2.5 px-3">1080 × 1350 px</td>
                    <td className="py-2.5 px-3">แชร์ Facebook, กลุ่มชุมชน, IG, LINE</td>
                    <td className="py-2.5 px-3">ลูกโป่งชื่อเด่น + แถบสินน้ำใจ + QR Code สแกนแจ้งเบาะแส</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">ใบปลิว A4 ฉีกเบอร์</td>
                    <td className="py-2.5 px-3">1080 × 1528 px (A4)</td>
                    <td className="py-2.5 px-3">ปริ้นท์ติดเสาไฟ ปากซอย ตลาด คลินิกสัตว์</td>
                    <td className="py-2.5 px-3">มีเส้นประและช่องฉีกเบอร์โทร 6 ช่องด้านล่าง + QR Code</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-extrabold text-[#111827]">
              วิธีสร้างโปสเตอร์หมาหาย แมวหาย สัตว์เลี้ยงหาย ออนไลน์ฟรีใน 30 วินาที
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  step: "1. เลือกขนาดและธีมสี",
                  desc: "เลือกขนาดโซเชียล 4:5 แชร์ Facebook/LINE หรือใบปลิว A4 ที่มีช่องฉีกเบอร์โทร 6 ช่อง พร้อมธีมสีเตะตา 3 แบบ",
                },
                {
                  step: "2. แนบรูปและจุดที่หาย",
                  desc: "อัปโหลดรูปน้อง (รองรับรูปแนวตั้งไม่ตัดหัว) ระบุชื่อ สายพันธุ์ สีขน จังหวัด จุดสังเกต และเบอร์โทรติดต่อ",
                },
                {
                  step: "3. ปักหมุดแผนที่อัตโนมัติ",
                  desc: "เปิดลงแผนที่ 77 จังหวัดฟรี เพื่อให้คนใกล้เคียงเห็นประกาศและสแกน QR Code ส่งเบาะแสกลับมาได้ทันที",
                },
                {
                  step: "4. โหลดหรือแชร์ทันที",
                  desc: "กดดาวน์โหลดรูป PNG ความละเอียดสูง หรือกดแชร์รูปตรงเข้า LINE / กลุ่ม Facebook ชุมชนได้ในคลิกเดียว",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1"
                >
                  <p className="font-extrabold text-slate-900">{item.step}</p>
                  <p className="text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2.5">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <Share2 size={16} className="text-mint-600" />
                คู่มือทำประกาศหมาหาย-แมวหาย &amp; ติดใบปลิว A4 ให้เจอไว
              </h2>
              <ul className="text-xs sm:text-sm text-slate-600 space-y-1.5 list-disc pl-5 leading-relaxed">
                <li>
                  <strong>ประกาศแมวหาย (รัศมี 300–500 เมตร):</strong> แมวมักหลบซ่อนใกล้บ้านในซอกตึก ใต้ท้องรถ หรือบ้านข้างเคียง ควรปริ้นท์ใบปลิว <strong>A4 ฉีกเบอร์</strong> ติดรอบซอย ป้อมยาม และร้านค้าใกล้บ้าน พร้อมใส่ซองพลาสติกใสกันฝน
                </li>
                <li>
                  <strong>ประกาศหมาหาย (รัศมี 1–3 กม.):</strong> สุนัขมักเดินตามถนนใหญ่หรือชุมชน เลือกธีมสี <strong>แดงด่วน</strong> หรือ <strong>เหลือง-ดำ</strong> เพื่อให้คนขับรถผ่านอ่านเบอร์โทรและเห็นรูปชัดใน 3 วินาที แล้วติดตามปากซอย ตลาด วินมอเตอร์ไซค์ และคลินิกสัตว์
                </li>
                <li>
                  <strong>รูปถ่ายและคำเตือนสำคัญ:</strong> เลือกรูปที่เห็นหน้าและสีขน/ปลอกคอชัดเจนที่สุด (ระบบรองรับรูปแนวตั้งไม่ตัดหัว) และถ้าสัตว์เลี้ยงขี้ตกใจให้เขียนย้ำว่า &ldquo;ห้ามวิ่งไล่จับ ให้ถ่ายรูปแล้วโทรแจ้งทันที&rdquo;
                </li>
                <li>
                  <strong>แชร์ออนไลน์ + QR Code ปักหมุด:</strong> ดาวน์โหลดโปสเตอร์ขนาด 4:5 (1080×1350 px) แชร์ลงกลุ่ม Facebook ตามหาสัตว์หายและ LINE หมู่บ้าน พร้อม QR Code ให้คนพบเห็นสแกนดูพิกัดล่าสุดบนแผนที่และแจ้งเบาะแสได้ทันที
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2.5">
              <h2 className="text-base font-bold text-[#111827]">
                คำถามที่พบบ่อยเกี่ยวกับการสร้างโปสเตอร์สัตว์หาย (FAQ)
              </h2>
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600">
                <div>
                  <p className="font-bold text-slate-900">สร้างโปสเตอร์หมาหาย-แมวหาย เสียค่าใช้จ่ายไหม?</p>
                  <p>ฟรี 100% ไม่ต้องสมัครสมาชิก ไม่ต้องล็อกอิน และสร้างได้ไม่จำกัดจำนวนครั้ง</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">ทำใบปลิว A4 แบบมีช่องฉีกเบอร์โทรด้านล่างได้ไหม?</p>
                  <p>ได้ครับ เลือกโหมด &ldquo;A4 ฉีกเบอร์&rdquo; ด้านบน ระบบจะเพิ่มเส้นประและแถบฉีกเบอร์โทร 6 ช่องพร้อมสั่งปริ้นท์ A4 ทันที</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">QR Code บนโปสเตอร์เอาไว้ทำอะไร?</p>
                  <p>คนเดินผ่านป้ายหรือเห็นรูปในกลุ่มเฟสสามารถสแกนเพื่อดูพิกัดจุดหายล่าสุดบนแผนที่และกดแจ้งเบาะแสได้ทันที</p>
                </div>
                <div className="pt-1 flex flex-wrap gap-3">
                  <Link
                    href="/find/guide/lost-cat"
                    className="text-xs font-semibold text-mint-700 hover:underline"
                  >
                    คู่มือตามหาแมวหาย 24 ชม.แรก →
                  </Link>
                  <Link
                    href="/find/guide/lost-dog"
                    className="text-xs font-semibold text-mint-700 hover:underline"
                  >
                    คู่มือตามหาหมาหาย 24 ชม.แรก →
                  </Link>
                  <Link
                    href="/find/guide/found-pet"
                    className="text-xs font-semibold text-mint-700 hover:underline"
                  >
                    พบสัตว์หลงทำไงดี →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
          </div>
        </details>
      </main>

      {/* Post-Download Success & Map Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-xl relative">
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="ปิดหน้าต่าง"
            >
              <X size={18} />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-mint-100 text-mint-700 flex items-center justify-center">
              <CheckCircle2 size={24} />
            </div>

            {lastPosterPreviewUrl && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1.5">
                <img
                  src={lastPosterPreviewUrl}
                  alt="รูปโปสเตอร์สัตว์หายที่สร้างเสร็จแล้ว"
                  className="w-full max-h-[260px] object-contain rounded-xl mx-auto"
                />
                <p className="text-[11px] font-medium text-slate-500 text-center">
                  📱 หากเปิดจาก LINE / Facebook: กดค้างที่รูปแล้วเลือก &ldquo;บันทึกรูปภาพ&rdquo; ได้เลย
                </p>
              </div>
            )}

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
                  <button
                    type="button"
                    onClick={handleSharePosterFile}
                    className="w-full py-3 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 size={15} /> แชร์รูปโปสเตอร์เข้า LINE / Facebook ทันที
                  </button>
                  <Link
                    href={`/find/${publishedPostId}`}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={15} /> เปิดดูหน้าประกาศของคุณ
                  </Link>
                  <button
                    type="button"
                    onClick={handleCopyShareCaption}
                    className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} />
                    {copiedCaption ? "คัดลอกแคปชั่นแล้ว!" : "คัดลอกแคปชั่นพร้อมโพสต์ FB / LINE"}
                  </button>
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
                    onClick={handleSharePosterFile}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 size={15} /> แชร์รูปโปสเตอร์เข้า LINE / Facebook ทันที
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyShareCaption}
                    className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} />
                    {copiedCaption ? "คัดลอกแคปชั่นแล้ว!" : "คัดลอกแคปชั่นพร้อมโพสต์ FB / LINE"}
                  </button>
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
