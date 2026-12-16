"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bird,
  Cat,
  Dog,
  Navigation,
  PawPrint,
  Phone,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import { auth, db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import {
  compressImageFile,
  findMatchingLostFoundPosts,
  parseLostFoundText,
  type LostFoundPost,
  type MatchedLostFoundPost,
} from "@/lib/lostFoundUtils";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";

const LostFoundMap = dynamic(() => import("@/components/lost-found/LostFoundMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-64 rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      กำลังโหลดแผนที่...
    </div>
  ),
});

function FindPostFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const paramType = searchParams.get("type") === "found" ? "found" : "lost";
  const paramProvince = searchParams.get("province") || "";
  const paramPetId = searchParams.get("petId") || "";
  const editId = searchParams.get("editId") || "";

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(Boolean(editId || paramPetId));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [postType, setPostType] = useState<"lost" | "found">(paramType);
  const [petName, setPetName] = useState("");
  const [species, setSpecies] = useState<"สุนัข" | "แมว" | "นก" | "อื่นๆ">("แมว");
  const [breed, setBreed] = useState("");
  const [color, setColor] = useState("");
  const [gender, setGender] = useState("ไม่ทราบ");
  const [province, setProvince] = useState(
    THAI_PROVINCES.includes(paramProvince) ? paramProvince : "มหาสารคาม"
  );
  const [area, setArea] = useState("");
  const [location, setLocation] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [details, setDetails] = useState("");
  const [reward, setReward] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [photos, setPhotos] = useState<{ file?: File; url: string }[]>([]);
  const [primaryPhotoIdx, setPrimaryPhotoIdx] = useState(0);
  const [linkedPetId, setLinkedPetId] = useState("");
  const [matches, setMatches] = useState<MatchedLostFoundPost[]>([]);
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState("");
  const [smartPasteStatus, setSmartPasteStatus] = useState<string | null>(null);

  const applySmartPaste = (raw: string) => {
    const parsed = parseLostFoundText(raw);
    const filled: string[] = [];
    if (parsed.type) {
      setPostType(parsed.type);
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
      filled.push("รายละเอียด");
    }
    setSmartPasteStatus(
      filled.length > 0
        ? `ดึงข้อมูลอัตโนมัติแล้ว (${filled.join(", ")}) — ตรวจสอบและปักหมุดได้เลยครับ`
        : "ไม่พบข้อมูลที่ดึงได้ ลองพิมพ์เพิ่มชื่อ/จังหวัด/เบอร์โทร แล้วกดอีกครั้งครับ"
    );
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      if (u && !contactName && !editId) {
        setContactName(u.displayName || "");
      }
    });
    return () => unsub();
  }, [contactName, editId]);

  // Load existing post for edit OR prefill clinic pet
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (editId) {
          const snap = await getDoc(doc(db, "lost_found_posts", editId));
          if (snap.exists() && active) {
            const d = snap.data() as LostFoundPost;
            setPostType(d.type || "lost");
            setPetName(d.petName || "");
            setSpecies((d.species as any) || "แมว");
            setBreed(d.breed || "");
            setColor(d.color || "");
            setGender(d.gender || "ไม่ทราบ");
            setProvince(d.province || "มหาสารคาม");
            setArea(d.area || "");
            setLocation(d.location || "");
            setLat(typeof d.lat === "number" ? d.lat : null);
            setLng(typeof d.lng === "number" ? d.lng : null);
            setEventDate(d.eventDate || new Date().toISOString().split("T")[0]);
            setDetails(d.details || "");
            setReward(d.reward || "");
            setContactName(d.contactName || "");
            setContactPhone(d.contactPhone || "");
            const existingPhotos = Array.from(
              new Set([d.imageUrl, ...(d.imageUrls || [])].filter(Boolean))
            );
            setPhotos(existingPhotos.map((url) => ({ url })));
            setPrimaryPhotoIdx(0);
            setLinkedPetId((d as any).linkedPetId || "");
          }
        } else if (paramPetId) {
          const petSnap = await getDoc(doc(db, "pets", paramPetId));
          if (petSnap.exists() && active) {
            const pData = petSnap.data() as any;
            setPostType("lost");
            setPetName(pData.name || "");
            if (pData.species === "สุนัข" || pData.species === "แมว" || pData.species === "นก") {
              setSpecies(pData.species);
            } else {
              setSpecies("อื่นๆ");
            }
            setBreed(pData.breed || "");
            setColor(pData.color || "");
            setGender(pData.gender || "ไม่ทราบ");
            if (pData.imageUrl) {
              setPhotos([{ url: pData.imageUrl }]);
              setPrimaryPhotoIdx(0);
            }
            setLinkedPetId(paramPetId);
            if (pData.ownerId) {
              const ownerSnap = await getDoc(doc(db, "owners", pData.ownerId));
              if (ownerSnap.exists() && active) {
                const oData = ownerSnap.data() as any;
                setContactName(oData.name || "");
                setContactPhone(oData.phone || "");
              }
            }
          }
        }
      } catch (err) {
        console.error("Load prefill/edit error:", err);
      } finally {
        if (active) setLoadingInitial(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [editId, paramPetId]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      alert("เบราว์เซอร์นี้ไม่รองรับ GPS กรุณาคลิกปักหมุดบนแผนที่ได้เลยครับ");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        alert("ไม่สามารถดึงพิกัด GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง หรือคลิกปักหมุดบนแผนที่");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactPhone.trim() || !location.trim()) {
      alert("กรุณากรอกจุดสังเกตที่หาย/พบ และเบอร์โทรศัพท์ติดต่อ");
      return;
    }
    setIsSubmitting(true);
    try {
      if (currentUser) {
        try {
          const userSnap = await getDoc(doc(db, "lost_found_users", currentUser.uid));
          if (userSnap.exists() && userSnap.data()?.status === "suspended") {
            const reason = userSnap.data()?.banReason;
            alert(
              `บัญชีของคุณถูกระงับการลงประกาศชั่วคราว${reason ? ` (${reason})` : ""} กรุณาติดต่อผู้ดูแลระบบ`
            );
            setIsSubmitting(false);
            return;
          }
        } catch {
          // Ignore if lost_found_users rule is not yet published
        }
      }

      // Reorder so primary photo is first in imageUrls
      const orderedPhotos =
        photos.length > 0
          ? [
              photos[primaryPhotoIdx] || photos[0],
              ...photos.filter((_, i) => i !== (photos[primaryPhotoIdx] ? primaryPhotoIdx : 0)),
            ]
          : [];

      const uploadedUrls: string[] = [];
      for (const item of orderedPhotos) {
        if (item.file) {
          const compressed = await compressImageFile(item.file, 960, 0.78);
          const url = await uploadImage(
            compressed,
            `lost_found/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${compressed.name}`
          );
          uploadedUrls.push(url);
        } else if (item.url) {
          uploadedUrls.push(item.url);
        }
      }
      const finalImageUrl = uploadedUrls[0] || "";

      const nowIso = new Date().toISOString();
      const payload = {
        type: postType,
        petName: petName.trim(),
        species,
        breed: breed.trim(),
        color: color.trim(),
        gender,
        province,
        area: area.trim(),
        location: location.trim(),
        lat,
        lng,
        eventDate,
        details: details.trim(),
        reward: postType === "lost" ? reward.trim() : "",
        contactName: contactName.trim() || "ผู้แจ้ง",
        contactPhone: contactPhone.trim(),
        imageUrl: finalImageUrl,
        imageUrls: uploadedUrls,
        linkedPetId: linkedPetId || "",
        updatedAt: nowIso,
      };

      if (editId) {
        await updateDoc(doc(db, "lost_found_posts", editId), payload);
        queryClient.invalidateQueries({ queryKey: ["lost-found-posts"] });
        await fetch("/api/lost-found?fresh=1").catch(() => null);
        router.push(`/find/${editId}`);
        return;
      }

      const docRef = await addDoc(collection(db, "lost_found_posts"), {
        ...payload,
        status: "active",
        sightingsCount: 0,
        authorUid: currentUser?.uid || "",
        authorEmail: currentUser?.email || "",
        authorPhoto: currentUser?.photoURL || "",
        createdAt: nowIso,
      });

      fetch("/api/lost-found/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "new_post", postId: docRef.id }),
      }).catch(() => null);

      if (postType === "found" && currentUser?.uid) {
        await setDoc(
          doc(db, "pet_heroes", currentUser.uid),
          {
            uid: currentUser.uid,
            displayName: currentUser.displayName || "อาสาสมัครคนรักสัตว์",
            photoURL: currentUser.photoURL || "",
            points: increment(10),
            foundCount: increment(1),
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => null);
      }

      const freshRes = await fetch("/api/lost-found?fresh=1").catch(() => null);
      const freshJson = freshRes?.ok ? await freshRes.json() : { posts: [] };
      const allPosts: LostFoundPost[] = freshJson.posts || [];
      queryClient.setQueryData(["lost-found-posts"], allPosts);

      const createdPost: LostFoundPost = {
        id: docRef.id,
        ...payload,
        status: "active",
        sightingsCount: 0,
        createdAt: nowIso,
      };
      const foundMatches = findMatchingLostFoundPosts(createdPost, allPosts);
      if (foundMatches.length > 0) {
        setMatches(foundMatches);
        setIsSubmitting(false);
        return;
      }

      router.push(`/find/${docRef.id}`);
    } catch (err) {
      console.error("Save find post error:", err);
      alert("เกิดข้อผิดพลาดในการบันทึกประกาศ กรุณาลองใหม่อีกครั้ง");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white sm:bg-[#FAFAFA] flex flex-col">
      {/* Clean IG-style Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-100 sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/find"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 hover:text-slate-950"
          >
            <ArrowLeft size={18} /> กลับ
          </Link>
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
            {editId ? "แก้ไขประกาศ" : "ลงประกาศใหม่"}
          </h1>
          <div className="w-14" />
        </div>
      </header>

      <main className="max-w-2xl mx-auto w-full px-4 py-5 pb-14 flex-1">
        {loadingInitial ? (
          <div className="h-96 rounded-2xl bg-slate-100 animate-pulse" />
        ) : matches.length > 0 ? (
          <div className="bg-white rounded-2xl border border-amber-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-800">
              <Sparkles size={20} className="text-amber-500" />
              <h2 className="text-base font-extrabold">
                บันทึกแล้ว! และพบประกาศที่คล้ายกัน {matches.length} รายการ
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              ระบบพบประกาศในพื้นที่ใกล้เคียงหรือลักษณะตรงกัน ลองเช็กดูว่าใช่น้องตัวเดียวกันไหมครับ:
            </p>
            <div className="space-y-2.5">
              {matches.map(({ post: mp, score, reasons }) => (
                <div
                  key={mp.id}
                  className="p-3 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {mp.imageUrl ? (
                      <img
                        src={mp.imageUrl}
                        alt={mp.petName || mp.species}
                        className="w-14 h-14 rounded-xl object-cover border border-amber-200 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center text-mint-600 shrink-0">
                        {mp.species === "แมว" ? (
                          <Cat size={22} />
                        ) : mp.species === "นก" ? (
                          <Bird size={22} />
                        ) : (
                          <Dog size={22} />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold mb-0.5">
                        เหมือน {score}%
                      </span>
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {mp.petName || `พบ${mp.species}หลง`} • จ.{mp.province || "มหาสารคาม"}
                      </p>
                      <p className="text-xs text-slate-600 truncate">{reasons.join(" • ")}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <a
                      href={`tel:${mp.contactPhone}`}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Phone size={12} /> โทร
                    </a>
                    <Link
                      href={`/find/${mp.id}`}
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold text-center"
                    >
                      ดูเคส
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <Link
              href="/find"
              className="block w-full py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-center text-xs font-bold"
            >
              กลับหน้าฟีดหลัก
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Post Type Selector */}
            <div className="grid grid-cols-2 gap-2.5 bg-slate-100 p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => setPostType("lost")}
                className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  postType === "lost"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <AlertCircle size={14} /> สัตว์เลี้ยงหาย
              </button>
              <button
                type="button"
                onClick={() => setPostType("found")}
                className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  postType === "found"
                    ? "bg-mint-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <PawPrint size={14} /> ตามหาเจ้าของ
              </button>
            </div>

            {/* Smart Paste Bar (1-Click Auto-Fill from Facebook/LINE Text) */}
            <div className="rounded-2xl border border-mint-200/80 bg-mint-50/50 p-3.5 space-y-2">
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

            {/* Multi-Photo Upload (Up to 3 Photos) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  รูปภาพน้อง (ใส่ได้สูงสุด 3 รูป • รูปหลักแสดงบนการ์ด &amp; โปสเตอร์)
                </label>
                <span className="text-[11px] font-semibold text-slate-400">
                  {photos.length}/3 รูป
                </span>
              </div>

              {photos.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2.5">
                    {photos.map((p, idx) => {
                      const isPrimary = idx === primaryPhotoIdx;
                      return (
                        <div
                          key={`${p.url}-${idx}`}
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
                            title="ตั้งเป็นรูปหลัก"
                          >
                            <img
                              src={p.url}
                              alt={`รูปน้อง ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          {isPrimary ? (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-mint-600 text-white text-[9px] font-bold">
                              รูปหลัก
                            </span>
                          ) : (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-semibold">
                              รูป #{idx + 1}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPhotos((prev) => {
                                const next = prev.filter((_, i) => i !== idx);
                                if (primaryPhotoIdx >= next.length) {
                                  setPrimaryPhotoIdx(Math.max(0, next.length - 1));
                                }
                                return next;
                              });
                            }}
                            aria-label="ลบรูปนี้"
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      );
                    })}

                    {photos.length < 3 && (
                      <label className="aspect-square rounded-xl border-2 border-dashed border-slate-200 hover:border-mint-400 bg-slate-50/70 hover:bg-mint-50/40 flex flex-col items-center justify-center gap-1 text-slate-500 cursor-pointer transition-colors">
                        <Upload size={18} className="text-mint-600" />
                        <span className="text-[11px] font-bold">เพิ่มรูป</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            const remaining = Math.max(0, 3 - photos.length);
                            const toAdd = files.slice(0, remaining).map((file) => ({
                              file,
                              url: URL.createObjectURL(file),
                            }));
                            if (toAdd.length > 0) {
                              setPhotos((prev) => [...prev, ...toAdd].slice(0, 3));
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    * แตะที่รูปเพื่อตั้งเป็น <strong>รูปหลัก</strong> (รูปที่เหลือจะแสดงในหน้าประกาศให้คนดูหลายมุม)
                  </p>
                </div>
              ) : (
                <label className="block w-full rounded-2xl border border-dashed border-slate-300 hover:border-mint-500 bg-slate-50 overflow-hidden cursor-pointer transition">
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Upload size={26} className="text-mint-600" />
                    <p className="text-xs font-bold text-slate-700">
                      แตะเพื่อเลือกรูปภาพน้อง (สูงสุด 3 รูป)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      ระบบย่อขนาดให้อัตโนมัติ รองรับทั้งแนวตั้งและแนวนอน
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []).slice(0, 3);
                      if (files.length > 0) {
                        setPhotos(
                          files.map((file) => ({ file, url: URL.createObjectURL(file) }))
                        );
                        setPrimaryPhotoIdx(0);
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>

            {/* Pet Info */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อน้อง {postType === "found" && "(ถ้าทราบ)"}
                  </label>
                  <input
                    type="text"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    placeholder={postType === "lost" ? "เช่น มูมู่, ถุงเงิน" : "ไม่ทราบเว้นว่างได้"}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชนิดสัตว์ *</label>
                  <select
                    value={species}
                    onChange={(e) => setSpecies(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  >
                    <option value="แมว">แมว</option>
                    <option value="สุนัข">สุนัข</option>
                    <option value="นก">นก</option>
                    <option value="อื่นๆ">สัตว์อื่นๆ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เพศ</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  >
                    <option value="ไม่ทราบ">ไม่ทราบ / ไม่ระบุ</option>
                    <option value="ผู้">เพศผู้</option>
                    <option value="เมีย">เพศเมีย</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สายพันธุ์</label>
                  <input
                    type="text"
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    placeholder="เช่น ไทย, สก๊อตติช, ปอม"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สี / จุดสังเกต</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="เช่น ส้มขาว ใส่ปลอกคอสีแดง"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">จังหวัด *</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  >
                    {THAI_PROVINCES.map((pv) => (
                      <option key={pv} value={pv}>
                        {pv}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">อำเภอ / เขต</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="เช่น เมือง, จตุจักร"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่{postType === "lost" ? "หาย" : "พบ"} *
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  จุดสังเกต / ซอย / สถานที่ใกล้เคียง *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="เช่น ซอยข้างเซเว่น ท่าขอนยาง หรือ หน้าหอพัก..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รายละเอียดเพิ่มเติม</label>
                <textarea
                  rows={2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="นิสัย กลัวคนไหม ตำหนิ หรือช่วงเวลาที่หาย..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อผู้ติดต่อ</label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="เช่น คุณเอ"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรติดต่อ *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="09x-xxx-xxxx"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
              </div>

              {postType === "lost" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สินน้ำใจ (ถ้ามี)</label>
                  <input
                    type="text"
                    value={reward}
                    onChange={(e) => setReward(e.target.value)}
                    placeholder="เช่น 1,000 บาท"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm sm:text-xs bg-slate-50 focus:bg-white focus:border-slate-400 outline-none"
                  />
                </div>
              )}
            </div>

            {/* Full-Width Map Picker */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  ปักหมุดจุดหาย / พบ (คลิกบนแผนที่ได้เลย)
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  disabled={isLocating}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold"
                >
                  <Navigation size={12} /> {isLocating ? "กำลังหา..." : "ใช้ตำแหน่งปัจจุบัน"}
                </button>
              </div>
              <LostFoundMap
                mode="picker"
                lat={lat}
                lng={lng}
                onPick={(pickedLat, pickedLng) => {
                  setLat(pickedLat);
                  setLng(pickedLng);
                }}
                heightClass="h-64"
              />
              {typeof lat === "number" && typeof lng === "number" && (
                <p className="text-[11px] text-mint-700 font-semibold tabular-nums">
                  พิกัด: {lat}, {lng} (ลากหมุดเพื่อปรับจุดได้)
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[11px] text-amber-900 flex items-start gap-2">
              <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>เตือนภัยมิจฉาชีพ:</strong> ห้ามโอนเงินสินน้ำใจล่วงหน้าก่อนเห็นตัวน้องจริง
              </span>
            </div>

            <div className="flex gap-2.5">
              <Link
                href="/find"
                className="flex-1 py-3 rounded-full border border-slate-200 bg-white text-center text-xs font-bold text-slate-700"
              >
                ยกเลิก
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-[2] py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? "กำลังบันทึก..." : editId ? "บันทึกการแก้ไข" : "โพสต์ประกาศทันที"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default function FindPostPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <FindPostFormContent />
    </Suspense>
  );
}
