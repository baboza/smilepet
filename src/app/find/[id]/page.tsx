"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { doc, getDoc, getDocs, addDoc, updateDoc, collection, query, where, increment } from "firebase/firestore";
import {
  ArrowLeft,
  Phone,
  Download,
  Share2,
  CheckCircle2,
  MapPin,
  Calendar,
  AlertCircle,
  MessageSquarePlus,
  Upload,
  Navigation,
  ExternalLink,
  Flag,
  Stethoscope,
  Sparkles,
  Heart,
  PawPrint,
  Gift,
  AlertTriangle,
  Cat,
  Dog,
  Bird,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import {
  compressImageFile,
  generateLostFoundPoster,
  findMatchingLostFoundPosts,
  formatThaiDate,
  getPetFallbackLabel,
  type LostFoundPost,
  type LostFoundSighting,
  type MatchedLostFoundPost,
} from "@/lib/lostFoundUtils";

const LostFoundMap = dynamic(() => import("@/components/lost-found/LostFoundMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-48 rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      กำลังโหลดแผนที่...
    </div>
  ),
});

export default function LostFoundPostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [post, setPost] = useState<LostFoundPost | null>(null);
  const [matches, setMatches] = useState<MatchedLostFoundPost[]>([]);
  const [sightings, setSightings] = useState<LostFoundSighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Sighting form
  const [sightingMsg, setSightingMsg] = useState("");
  const [sightingLoc, setSightingLoc] = useState("");
  const [sightingPhone, setSightingPhone] = useState("");
  const [sightingFile, setSightingFile] = useState<File | null>(null);
  const [sightingPreview, setSightingPreview] = useState("");
  const [sightingLat, setSightingLat] = useState<number | null>(null);
  const [sightingLng, setSightingLng] = useState<number | null>(null);
  const [showSightingMap, setShowSightingMap] = useState(false);
  const [isSavingSighting, setIsSavingSighting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDoc(doc(db, "lost_found_posts", id));
        if (snap.exists()) {
          const loadedPost: LostFoundPost = {
            id: snap.id,
            ...(snap.data() as any),
            province: (snap.data() as any).province || "มหาสารคาม",
          };
          setPost(loadedPost);
          setLoading(false);

          // Load sightings and Smart Match in background so main card renders immediately
          getDocs(query(collection(db, "lost_found_sightings"), where("postId", "==", id)))
            .then((sSnap) => {
              setSightings(
                sSnap.docs
                  .map((d) => ({ id: d.id, ...(d.data() as any) }) as LostFoundSighting)
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              );
            })
            .catch(() => null);

          if (loadedPost.status !== "reunited") {
            fetch("/api/lost-found")
              .then((r) => (r.ok ? r.json() : { posts: [] }))
              .then((feedRes) => {
                if (Array.isArray(feedRes.posts)) {
                  setMatches(findMatchingLostFoundPosts(loadedPost, feedRes.posts));
                }
              })
              .catch(() => null);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleUseSightingGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setSightingLat(Number(pos.coords.latitude.toFixed(6)));
      setSightingLng(Number(pos.coords.longitude.toFixed(6)));
      setShowSightingMap(true);
    });
  };

  const handleSightingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !sightingMsg.trim()) return;
    setIsSavingSighting(true);
    try {
      let imageUrl = "";
      if (sightingFile) {
        const compressed = await compressImageFile(sightingFile, 900, 0.78);
        imageUrl = await uploadImage(
          compressed,
          `lost_found_sightings/${post.id}/${Date.now()}_${compressed.name}`
        );
      }

      const newItem = {
        postId: post.id,
        message: sightingMsg.trim(),
        location: sightingLoc.trim(),
        reporterPhone: sightingPhone.trim(),
        ...(imageUrl ? { imageUrl } : {}),
        ...(typeof sightingLat === "number" && typeof sightingLng === "number"
          ? { lat: sightingLat, lng: sightingLng }
          : {}),
        createdAt: new Date().toISOString(),
      };
      const ref = await addDoc(collection(db, "lost_found_sightings"), newItem);
      await updateDoc(doc(db, "lost_found_posts", post.id), {
        sightingsCount: increment(1),
      });
      fetch("/api/lost-found/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "new_sighting",
          postId: post.id,
          sightingLocation: sightingLoc.trim(),
        }),
      }).catch(() => null);
      setSightings((prev) => [{ id: ref.id, ...newItem }, ...prev]);
      setPost((prev) => (prev ? { ...prev, sightingsCount: (prev.sightingsCount || 0) + 1 } : null));
      setSightingMsg("");
      setSightingLoc("");
      setSightingPhone("");
      setSightingFile(null);
      setSightingPreview("");
      setSightingLat(null);
      setSightingLng(null);
      setShowSightingMap(false);
    } catch {
      alert("ไม่สามารถบันทึกเบาะแสได้");
    } finally {
      setIsSavingSighting(false);
    }
  };

  const handleShare = async () => {
    if (!post) return;
    const url = `${window.location.origin}/find/${post.id}`;
    const text = `${
      post.type === "lost" ? "ตามหาสัตว์หาย" : "ตามหาเจ้าของ"
    }: ${post.petName || post.species} จ.${post.province || "มหาสารคาม"} ${post.location} โทร ${post.contactPhone}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url });
        return;
      } catch {
        // fallback
      }
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    alert("คัดลอกลิงก์ประกาศแล้ว แชร์ลง Facebook / LINE ได้เลยครับ!");
  };

  const handleMarkReunited = async () => {
    if (!post) return;
    const last4 = post.contactPhone.replace(/\D/g, "").slice(-4);
    const input = window.prompt(
      `ยืนยันเปลี่ยนสถานะเป็น "กลับบ้านแล้ว / เจอตัวแล้ว"\nกรุณากรอกเลขท้าย 4 ตัวของเบอร์ผู้ติดต่อ:`
    );
    if (input === null) return;
    if (last4 && input.trim() !== last4) {
      alert("เลขท้าย 4 ตัวไม่ตรงกับผู้ลงประกาศครับ");
      return;
    }
    await updateDoc(doc(db, "lost_found_posts", post.id), {
      status: "reunited",
      updatedAt: new Date().toISOString(),
    });
    setPost((prev) => (prev ? { ...prev, status: "reunited" } : null));
  };

  const handleReport = async () => {
    if (!post) return;
    const reason = window.prompt("ระบุเหตุผลที่ต้องการรายงานโพสต์นี้ (เช่น สแปม / ข้อมูลเท็จ):");
    if (!reason?.trim()) return;
    await addDoc(collection(db, "lost_found_reports"), {
      postId: post.id,
      reason: reason.trim(),
      createdAt: new Date().toISOString(),
    });
    alert("ส่งรายงานให้ผู้ดูแลระบบตรวจสอบเรียบร้อยแล้วครับ");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white/95 backdrop-blur-md border-b border-mint-100 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link href="/find" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <ArrowLeft size={16} className="text-mint-700" />
            <span>SmilePet Find</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-mint-700">
            <Stethoscope size={15} /> SmilePet
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 flex-1">
        {loading ? (
          <div className="h-96 bg-white rounded-3xl border border-slate-200 animate-pulse" />
        ) : !post ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
            <p className="font-bold text-slate-800">ไม่พบประกาศที่ต้องการ</p>
            <Link
              href="/find"
              className="inline-flex items-center gap-1 text-xs font-bold text-mint-700 hover:underline"
            >
              <ArrowLeft size={14} /> กลับหน้ากระดานสัตว์หาย
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            {(() => {
              const gallery = Array.from(
                new Set([post.imageUrl, ...(post.imageUrls || [])].filter(Boolean))
              );
              const currentSrc = gallery[activePhotoIdx] || gallery[0];
              if (!currentSrc) return null;
              return (
                <div className="border-b border-slate-100">
                  <div className="relative w-full max-h-[460px] bg-slate-100 overflow-hidden flex items-center justify-center">
                    <img
                      src={currentSrc}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-35"
                    />
                    <img
                      src={currentSrc}
                      alt={post.petName || post.species}
                      className="relative max-h-[460px] w-auto max-w-full object-contain"
                    />
                    {gallery.length > 1 && (
                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-bold">
                        {activePhotoIdx + 1} / {gallery.length}
                      </span>
                    )}
                  </div>
                  {gallery.length > 1 && (
                    <div className="flex items-center justify-center gap-2 p-3 bg-white">
                      {gallery.map((src, idx) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                            idx === activePhotoIdx
                              ? "border-mint-600 ring-2 ring-mint-500/20"
                              : "border-slate-200 opacity-70 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={src}
                            alt={`${post.petName || post.species} มุมที่ ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold ${
                      post.status === "reunited"
                        ? "bg-emerald-100 text-emerald-700"
                        : post.type === "lost"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-sky-100 text-sky-700"
                    }`}
                  >
                    {post.status === "reunited" ? (
                      <>
                        <Heart size={12} /> กลับบ้านแล้ว
                      </>
                    ) : post.type === "lost" ? (
                      <>
                        <AlertCircle size={12} /> สัตว์เลี้ยงหาย
                      </>
                    ) : (
                      <>
                        <PawPrint size={12} /> ตามหาเจ้าของ
                      </>
                    )}
                  </span>
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    {post.petName || getPetFallbackLabel(post.type, post.species)} ({post.species})
                  </h1>
                </div>
                {post.reward && post.status !== "reunited" && (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold">
                    <Gift size={13} /> สินน้ำใจ {post.reward}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl text-xs">
                <div>
                  <span className="text-slate-400">สายพันธุ์ / สี / เพศ:</span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {[post.breed, post.color, post.gender !== "ไม่ทราบ" ? post.gender : null]
                      .filter(Boolean)
                      .join(" • ") || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">วันที่{post.type === "lost" ? "หาย" : "พบ"}:</span>
                  <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                    <Calendar size={12} /> {formatThaiDate(post.eventDate)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">พิกัด:</span>
                  <p className="font-bold text-mint-700 mt-0.5 flex items-center gap-1">
                    <MapPin size={13} /> จ.{post.province || "มหาสารคาม"}
                    {post.area ? ` • ${post.area}` : ""} — {post.location}
                  </p>
                </div>
                {post.details && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-400">รายละเอียดเพิ่มเติม:</span>
                    <p className="text-slate-700 mt-0.5 leading-relaxed">{post.details}</p>
                  </div>
                )}
              </div>

              {typeof post.lat === "number" && typeof post.lng === "number" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">ตำแหน่งที่ปักหมุดไว้</span>
                    <a
                      href={`https://www.google.com/maps?q=${post.lat},${post.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-mint-700 hover:underline"
                    >
                      เปิดนำทาง Google Maps <ExternalLink size={12} />
                    </a>
                  </div>
                  <LostFoundMap
                    mode="viewer"
                    lat={post.lat}
                    lng={post.lng}
                    posts={[post]}
                    heightClass="h-48"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {post.sourceUrl && (
                  <a
                    href={post.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold shadow-xs"
                  >
                    <ExternalLink size={14} /> ดูโพสต์ต้นทางบน Facebook
                  </a>
                )}
                {post.contactPhone && /\d{6,}/.test(post.contactPhone) && (
                  <a
                    href={`tel:${post.contactPhone}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold shadow-xs"
                  >
                    <Phone size={14} /> โทร {post.contactPhone}
                    {post.contactName ? ` (${post.contactName})` : ""}
                  </a>
                )}
                <button
                  onClick={async () => {
                    setIsGeneratingPoster(true);
                    try {
                      await generateLostFoundPoster(post);
                    } finally {
                      setIsGeneratingPoster(false);
                    }
                  }}
                  disabled={isGeneratingPoster}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <Download size={14} /> {isGeneratingPoster ? "กำลังสร้าง..." : "โหลด Poster"}
                </button>
                <button
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  <Share2 size={14} /> แชร์ลิงก์เคสนี้
                </button>
                {post.status !== "reunited" && (
                  <button
                    onClick={handleMarkReunited}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                  >
                    <CheckCircle2 size={14} /> กลับบ้านแล้ว
                  </button>
                )}
              </div>

              {post.status !== "reunited" && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900 leading-relaxed flex items-start gap-2">
                  <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>เตือนภัยมิจฉาชีพ:</strong> ห้ามโอนเงินสินน้ำใจหรือค่าเดินทางล่วงหน้าก่อนเห็นตัวน้องจริง • SmilePet Find เป็นเพียงสื่อกลางช่วยเหลือฟรี ไม่หักค่าธรรมเนียมใดๆ
                  </span>
                </div>
              )}

              {/* Smart Match Section */}
              {matches.length > 0 && (
                <div className="pt-5 border-t border-slate-100 space-y-2.5">
                  <h2 className="text-xs font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500" />
                    ประกาศที่อาจเป็นตัวเดียวกัน ({matches.length})
                  </h2>
                  <div className="space-y-2">
                    {matches.map(({ post: mp, score, reasons }) => (
                      <div
                        key={mp.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {mp.imageUrl ? (
                            <img
                              src={mp.imageUrl}
                              alt={mp.petName || mp.species}
                              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-amber-200"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-mint-600 shrink-0">
                              {mp.species === "แมว" ? (
                                <Cat size={20} />
                              ) : mp.species === "นก" ? (
                                <Bird size={20} />
                              ) : (
                                <Dog size={20} />
                              )}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold mb-0.5">
                              เหมือน {score}%
                            </span>
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {mp.petName || `พบ${mp.species}หลง`} • จ.{mp.province || "มหาสารคาม"}
                            </p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {reasons.join(" • ")}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={`tel:${mp.contactPhone}`}
                            className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                          >
                            โทร
                          </a>
                          <Link
                            href={`/find/${mp.id}`}
                            className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold"
                          >
                            ดู
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sightings */}
              <div className="pt-5 border-t border-slate-100 space-y-3">
                <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertCircle size={14} className="text-amber-500" />
                  แจ้งเบาะแส / จุดที่พบล่าสุด ({sightings.length})
                </h2>

                {post.status !== "reunited" && (
                  <form
                    onSubmit={handleSightingSubmit}
                    className="bg-amber-50/60 border border-amber-200/80 p-3.5 rounded-2xl space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={sightingMsg}
                      onChange={(e) => setSightingMsg(e.target.value)}
                      placeholder="พบเห็นที่ไหน ลักษณะเป็นยังไง?"
                      className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-base sm:text-xs outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={sightingLoc}
                        onChange={(e) => setSightingLoc(e.target.value)}
                        placeholder="จุดที่พบ (ไม่บังคับ)"
                        className="px-3 py-2 bg-white border border-amber-200 rounded-xl text-base sm:text-xs outline-none"
                      />
                      <input
                        type="tel"
                        value={sightingPhone}
                        onChange={(e) => setSightingPhone(e.target.value)}
                        placeholder="เบอร์ติดต่อกลับ (ไม่บังคับ)"
                        className="px-3 py-2 bg-white border border-amber-200 rounded-xl text-base sm:text-xs outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer">
                        <Upload size={13} />
                        {sightingPreview ? "เปลี่ยนรูปเบาะแส" : "แนบรูปตอนเจอ"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setSightingFile(f);
                              setSightingPreview(URL.createObjectURL(f));
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowSightingMap((v) => !v)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 text-xs font-bold"
                      >
                        <MapPin size={13} /> {sightingLat ? "ปักหมุดแล้ว" : "ปักหมุดจุดที่เจอ"}
                      </button>
                      <button
                        type="button"
                        onClick={handleUseSightingGps}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 text-xs font-bold"
                      >
                        <Navigation size={13} /> GPS ปัจจุบัน
                      </button>
                    </div>

                    {sightingPreview && (
                      <img
                        src={sightingPreview}
                        alt="Sighting preview"
                        className="w-24 h-24 object-cover rounded-xl border border-amber-200"
                      />
                    )}

                    {showSightingMap && (
                      <LostFoundMap
                        mode="picker"
                        lat={sightingLat}
                        lng={sightingLng}
                        onPick={(la, ln) => {
                          setSightingLat(la);
                          setSightingLng(ln);
                        }}
                        heightClass="h-44"
                      />
                    )}

                    <button
                      type="submit"
                      disabled={isSavingSighting}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold disabled:opacity-60"
                    >
                      <MessageSquarePlus size={14} />{" "}
                      {isSavingSighting ? "กำลังส่ง..." : "ส่งเบาะแส"}
                    </button>
                  </form>
                )}

                {sightings.length > 0 ? (
                  <div className="space-y-2.5">
                    {sightings.map((s) => (
                      <div key={s.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-2">
                        <p className="font-semibold text-slate-800">{s.message}</p>
                        {s.imageUrl && (
                          <img
                            src={s.imageUrl}
                            alt="รูปเบาะแส"
                            className="max-h-48 rounded-xl border border-slate-200 object-cover"
                          />
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="inline-flex flex-wrap items-center gap-2">
                            {s.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={11} /> {s.location}
                              </span>
                            )}
                            {s.reporterPhone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone size={11} /> {s.reporterPhone}
                              </span>
                            )}
                            <span>{new Date(s.createdAt).toLocaleString("th-TH")}</span>
                          </span>
                          {typeof s.lat === "number" && typeof s.lng === "number" && (
                            <a
                              href={`https://www.google.com/maps?q=${s.lat},${s.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-mint-700 hover:underline inline-flex items-center gap-1"
                            >
                              ดูพิกัดที่เจอ <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">ยังไม่มีเบาะแสเพิ่มเติม</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
