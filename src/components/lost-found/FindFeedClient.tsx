"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  increment,
} from "firebase/firestore";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  Search,
  Plus,
  Phone,
  Share2,
  Download,
  CheckCircle2,
  Heart,
  X,
  Stethoscope,
  Map as MapIcon,
  LayoutGrid,
  Navigation,
  LogIn,
  LogOut,
  Edit,
  Trash2,
  Award,
  Cat,
  Dog,
  Bird,
  PawPrint,
  ClipboardList,
  MessageCircle,
  Zap,
  User,
  SlidersHorizontal,
  Home,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";

const LostFoundMap = dynamic(() => import("@/components/lost-found/LostFoundMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[520px] rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      กำลังโหลดแผนที่...
    </div>
  ),
});

import { CoffeeSupportBanner } from "@/components/lost-found/CommunitySupportSection";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import { PushAlertButton } from "@/components/pwa/PushAlertButton";
import { db, auth } from "@/lib/firebase/config";
import {
  generateLostFoundPoster,
  haversineDistanceKm,
  findMatchingLostFoundPosts,
  formatThaiDate,
  getPetFallbackLabel,
  type LostFoundPost,
} from "@/lib/lostFoundUtils";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";

const PAGE_SIZE = 18;

const fetchLostFoundPosts = async (fresh = false): Promise<LostFoundPost[]> => {
  const res = await fetch(fresh ? "/api/lost-found?fresh=1" : "/api/lost-found", {
    cache: fresh ? "no-store" : "default",
  });
  if (!res.ok) throw new Error("Failed to load lost-found posts");
  const data = await res.json();
  return data.posts || [];
};

export function FindFeedClient({ initialPosts }: { initialPosts: LostFoundPost[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const prefillProvince = searchParams.get("province") || "";
  const validPrefillProvince = THAI_PROVINCES.includes(prefillProvince) ? prefillProvince : "";

  const { data: posts = initialPosts } = useQuery({
    queryKey: ["lost-found-posts"],
    queryFn: () => fetchLostFoundPosts(false),
    initialData: initialPosts,
    staleTime: 15 * 1000,
  });

  const [typeFilter, setTypeFilter] = useState<"all" | "lost" | "found" | "reunited" | "mine">("all");
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [speciesFilter, setSpeciesFilter] = useState<"ทั้งหมด" | "สุนัข" | "แมว" | "นก" | "อื่นๆ">("ทั้งหมด");
  const [provinceFilter, setProvinceFilter] = useState<string>(validPrefillProvince || "ทั้งหมด");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [sortNearMe, setSortNearMe] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isGettingNearMe, setIsGettingNearMe] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Two-Way Reunite Modal State (for "ประกาศของฉัน")
  const [reuniteTargetPost, setReuniteTargetPost] = useState<LostFoundPost | null>(null);
  const [selectedHelperUid, setSelectedHelperUid] = useState<string>("");
  const [reunionNote, setReunionNote] = useState("");
  const [isConfirmingReunite, setIsConfirmingReunite] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      if (u) {
        const nowIso = new Date().toISOString();
        setDoc(
          doc(db, "lost_found_users", u.uid),
          {
            uid: u.uid,
            displayName: u.displayName || u.email || "ผู้ใช้งาน",
            email: u.email || "",
            photoURL: u.photoURL || "",
            lastLoginAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => null);
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Google login error:", err);
      alert("ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    if (typeFilter === "mine") setTypeFilter("all");
  };

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [typeFilter, speciesFilter, provinceFilter, searchQuery, sortNearMe]);

  const handleToggleNearMe = () => {
    if (sortNearMe) {
      setSortNearMe(false);
      return;
    }
    if (userCoords) {
      setSortNearMe(true);
      return;
    }
    if (!navigator.geolocation) {
      alert("เบราว์เซอร์นี้ไม่รองรับ GPS ครับ");
      return;
    }
    setIsGettingNearMe(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortNearMe(true);
        setIsGettingNearMe(false);
      },
      () => {
        setIsGettingNearMe(false);
        alert("กรุณาอนุญาตการเข้าถึงตำแหน่ง (GPS) เพื่อเรียงประกาศใกล้ตัวคุณ");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const stats = useMemo(() => {
    const activeLost = posts.filter((p) => p.type === "lost" && p.status !== "reunited").length;
    const activeFound = posts.filter((p) => p.type === "found" && p.status !== "reunited").length;
    const reunited = posts.filter((p) => p.status === "reunited").length;
    return { lost: activeLost, found: activeFound, reunited };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (typeFilter === "mine") {
        if (!currentUser || p.authorUid !== currentUser.uid) return false;
      } else {
        if (typeFilter === "lost" && (p.type !== "lost" || p.status === "reunited")) return false;
        if (typeFilter === "found" && (p.type !== "found" || p.status === "reunited")) return false;
        if (typeFilter === "reunited" && p.status !== "reunited") return false;
      }

      if (speciesFilter !== "ทั้งหมด" && p.species !== speciesFilter) return false;
      if (provinceFilter !== "ทั้งหมด" && (p.province || "มหาสารคาม") !== provinceFilter)
        return false;

      if (!q) return true;
      return (
        (p.petName || "").toLowerCase().includes(q) ||
        (p.breed || "").toLowerCase().includes(q) ||
        (p.color || "").toLowerCase().includes(q) ||
        (p.province || "").toLowerCase().includes(q) ||
        (p.area || "").toLowerCase().includes(q) ||
        (p.location || "").toLowerCase().includes(q) ||
        (p.details || "").toLowerCase().includes(q)
      );
    });

    if (sortNearMe && userCoords) {
      return [...list].sort((a, b) => {
        const da =
          typeof a.lat === "number" && typeof a.lng === "number"
            ? haversineDistanceKm(userCoords.lat, userCoords.lng, a.lat, a.lng)
            : 99999;
        const dbDist =
          typeof b.lat === "number" && typeof b.lng === "number"
            ? haversineDistanceKm(userCoords.lat, userCoords.lng, b.lat, b.lng)
            : 99999;
        return da - dbDist;
      });
    }

    return list;
  }, [posts, typeFilter, speciesFilter, provinceFilter, searchQuery, sortNearMe, userCoords, currentUser]);

  const visiblePosts = useMemo(
    () => filteredPosts.slice(0, visibleCount),
    [filteredPosts, visibleCount]
  );

  const reuniteHelpers = useMemo(() => {
    if (!reuniteTargetPost) return [];
    const map = new Map<string, { uid: string; name: string; role: string }>();
    const matchedOpposite = findMatchingLostFoundPosts(reuniteTargetPost, posts);
    for (const { post: mp } of matchedOpposite) {
      if (mp.authorUid && mp.authorUid !== currentUser?.uid && !map.has(mp.authorUid)) {
        map.set(mp.authorUid, {
          uid: mp.authorUid,
          name: mp.contactName || "ผู้แจ้งพบสัตว์หลง",
          role: mp.type === "found" ? "ผู้ลงประกาศพบสัตว์หลง" : "ผู้ลงประกาศ",
        });
      }
    }
    return Array.from(map.values());
  }, [reuniteTargetPost, posts, currentUser]);

  const handleMarkReunited = (post: LostFoundPost) => {
    setReuniteTargetPost(post);
    setSelectedHelperUid("");
    setReunionNote("");
  };

  const handleConfirmReunite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reuniteTargetPost) return;
    setIsConfirmingReunite(true);
    try {
      const chosenHelper = reuniteHelpers.find((h) => h.uid === selectedHelperUid);
      await updateDoc(doc(db, "lost_found_posts", reuniteTargetPost.id), {
        status: "reunited",
        ...(chosenHelper ? { helpedByUid: chosenHelper.uid, helpedByName: chosenHelper.name } : {}),
        ...(reunionNote.trim() ? { reunionNote: reunionNote.trim() } : {}),
        updatedAt: new Date().toISOString(),
      });

      if (chosenHelper && chosenHelper.uid !== currentUser?.uid) {
        await setDoc(
          doc(db, "pet_heroes", chosenHelper.uid),
          {
            uid: chosenHelper.uid,
            displayName: chosenHelper.name,
            points: increment(30),
            reunitedCount: increment(1),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }

      const freshList = await fetchLostFoundPosts(true);
      queryClient.setQueryData(["lost-found-posts"], freshList);
      setReuniteTargetPost(null);
    } catch (err) {
      console.error("Update status error:", err);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    } finally {
      setIsConfirmingReunite(false);
    }
  };

  const handleDeletePost = async (post: LostFoundPost) => {
    if (!currentUser || post.authorUid !== currentUser.uid) return;
    if (!window.confirm("ต้องการลบประกาศนี้ถาวรใช่หรือไม่?")) return;
    try {
      await deleteDoc(doc(db, "lost_found_posts", post.id));
      const freshList = await fetchLostFoundPosts(true);
      queryClient.setQueryData(["lost-found-posts"], freshList);
    } catch (err) {
      console.error("Delete post error:", err);
      alert("ไม่สามารถลบประกาศได้");
    }
  };

  const handleDownloadPoster = async (post: LostFoundPost) => {
    try {
      await generateLostFoundPoster(post);
    } catch (err) {
      console.error("Poster generation failed:", err);
      alert("ไม่สามารถสร้าง Poster ได้ กรุณาลองใหม่");
    }
  };

  const handleShareNative = async (post: LostFoundPost) => {
    const prefix =
      post.type === "lost" ? "ตามหาสัตว์เลี้ยงหาย" : "พบสัตว์เลี้ยงพลัดหลง";
    const shareText = `${prefix}: ${post.petName || post.species} จ.${post.province || "มหาสารคาม"} ${post.location} โทร ${post.contactPhone}`;
    const url = `${window.location.origin}/find/${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareText, text: shareText, url });
        return;
      } catch {
        // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      alert("คัดลอกข้อความและลิงก์สำหรับแชร์ลง Facebook/LINE แล้วครับ!");
    } catch {
      prompt("คัดลอกลิงก์ด้านล่างเพื่อแชร์:", url);
    }
  };

  return (
    <div className="min-h-screen bg-white sm:bg-[#FAFAFA] flex flex-col">
      {/* IG-Clean Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-100 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link href="/find" className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-mint-600 text-white flex items-center justify-center shrink-0">
              <Stethoscope size={16} />
            </div>
            <span className="truncate text-base font-extrabold tracking-tight text-slate-900">
              SmilePet Find
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/find/post"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-all"
            >
              <Plus size={14} /> ลงประกาศ
            </Link>
            <Link
              href="/find/poster"
              title="สร้างโปสเตอร์หมาหาย-แมวหาย ฟรี"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold bg-mint-50 hover:bg-mint-100 text-mint-800 border border-mint-200 transition-all"
            >
              <ImageIcon size={15} />
              <span className="hidden sm:inline">สร้างโปสเตอร์</span>
            </Link>
            <Link
              href="/find/heroes"
              title="ทำเนียบ Pet Hero"
              className="w-9 h-9 rounded-full hover:bg-slate-100 text-slate-700 flex items-center justify-center transition"
            >
              <Award size={18} />
            </Link>
            <Link
              href="/"
              title="หน้าแรกคลินิก"
              className="hidden sm:flex w-9 h-9 rounded-full hover:bg-slate-100 text-slate-700 items-center justify-center transition"
            >
              <Home size={18} />
            </Link>
            <PwaInstallButton />
            <PushAlertButton
              defaultProvince={provinceFilter !== "ทั้งหมด" ? provinceFilter : "ทั้งหมด"}
              uid={currentUser?.uid}
            />
            {currentUser ? (
              <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-full pl-1 pr-2 py-1">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || "User"}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-mint-600 text-white flex items-center justify-center text-[10px] font-bold">
                    <User size={12} />
                  </div>
                )}
                <button
                  onClick={() => setTypeFilter("mine")}
                  className="text-xs font-bold text-slate-800 hover:underline max-w-[76px] truncate"
                >
                  {currentUser.displayName?.split(" ")[0] || "ประกาศฉัน"}
                </button>
                <button
                  onClick={handleLogout}
                  title="ออกจากระบบ"
                  className="p-0.5 text-slate-400 hover:text-rose-600"
                >
                  <LogOut size={13} />
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                title="เข้าสู่ระบบด้วย Google"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                <LogIn size={14} />
                <span>เข้าสู่ระบบ</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* IG-Clean Centered Workspace */}
      <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-3 sm:py-5 pb-24 sm:pb-12 space-y-4 flex-1">
        <h1 className="sr-only">
          SmilePet Find — แจ้งหมาหาย แมวหาย พบสัตว์หลง ทั่วไทย 77 จังหวัด
        </h1>

        {/* Borderless Search + Icon Controls + Minimal Pills */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 rounded-full focus-within:bg-white focus-within:ring-1 focus-within:ring-slate-300 flex-1 transition-all">
              <Search size={15} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ, สายพันธุ์, จังหวัด..."
                className="w-full text-sm bg-transparent outline-none text-slate-900 placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-0.5 rounded-full text-slate-400 hover:text-slate-700 shrink-0"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleNearMe}
              disabled={isGettingNearMe}
              title="ใกล้ฉัน"
              className={`w-9 h-9 sm:w-auto sm:px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                sortNearMe
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Navigation size={15} />
              <span className="hidden sm:inline">{isGettingNearMe ? "..." : "ใกล้ฉัน"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              title="ตัวกรองจังหวัด / ชนิดสัตว์"
              className={`relative w-9 h-9 sm:w-auto sm:px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                showFilters || provinceFilter !== "ทั้งหมด" || speciesFilter !== "ทั้งหมด"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <SlidersHorizontal size={15} />
              <span className="hidden sm:inline">ตัวกรอง</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode((v) => (v === "map" ? "grid" : "map"))}
              title={viewMode === "map" ? "ดูฟีดรูปภาพ" : "ดูแผนที่"}
              className={`w-9 h-9 sm:w-auto sm:px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                viewMode === "map"
                  ? "bg-mint-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {viewMode === "map" ? <LayoutGrid size={15} /> : <MapIcon size={15} />}
              <span className="hidden sm:inline">{viewMode === "map" ? "ฟีด" : "แผนที่"}</span>
            </button>
          </div>

          {/* IG-Style Monochrome Chips */}
          <div className="grid grid-cols-4 sm:flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "ทั้งหมด", mobileLabel: "ทั้งหมด" },
                { id: "lost", label: `สัตว์หาย (${stats.lost})`, mobileLabel: `หาย (${stats.lost})` },
                { id: "found", label: `ตามหาเจ้าของ (${stats.found})`, mobileLabel: `หาเจ้าของ (${stats.found})` },
                { id: "reunited", label: `กลับบ้านแล้ว (${stats.reunited})`, mobileLabel: `กลับบ้าน (${stats.reunited})` },
                { id: "mine", label: "ประกาศของฉัน", mobileLabel: "ประกาศฉัน" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`${
                  tab.id === "mine" ? "hidden sm:inline-flex" : "inline-flex"
                } items-center justify-center px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  typeFilter === tab.id
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100"
                }`}
              >
                <span className="sm:hidden truncate">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Expandable Filter Panel */}
          {showFilters && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1">
                <select
                  value={provinceFilter}
                  onChange={(e) => setProvinceFilter(e.target.value)}
                  className="flex-1 sm:max-w-xs px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="ทั้งหมด">ทุกจังหวัด (77 จังหวัด)</option>
                  {THAI_PROVINCES.map((pv) => (
                    <option key={pv} value={pv}>
                      จ.{pv}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                  {(["ทั้งหมด", "สุนัข", "แมว", "นก", "อื่นๆ"] as const).map((sp) => (
                    <button
                      key={sp}
                      onClick={() => setSpeciesFilter(sp)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                        speciesFilter === sp
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
                {(provinceFilter !== "ทั้งหมด" || speciesFilter !== "ทั้งหมด") && (
                  <button
                    type="button"
                    onClick={() => {
                      setProvinceFilter("ทั้งหมด");
                      setSpeciesFilter("ทั้งหมด");
                    }}
                    className="text-xs font-bold text-rose-600 hover:underline shrink-0"
                  >
                    รีเซ็ต
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Interactive Map (Shown cleanly when Map View is active) */}
        {typeFilter !== "mine" && viewMode === "map" && (
          <section className="relative bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="absolute top-3 right-3 z-[400] px-3 py-1 rounded-full bg-white/95 border border-slate-200 shadow-xs text-[11px] font-bold text-slate-700">
              {filteredPosts.filter((p) => typeof p.lat === "number" && typeof p.lng === "number").length} หมุด
            </div>
            <LostFoundMap
              mode="viewer"
              posts={filteredPosts}
              onSelectPost={(p) => router.push(`/find/${p.id}`)}
              heightClass="h-[520px] sm:h-[620px] w-full rounded-none border-0"
            />
          </section>
        )}

        {/* Main IG-Style Feed Grid */}
        <main className="space-y-5">
          {typeFilter === "mine" && !currentUser ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 py-8 sm:py-12 px-4 sm:px-6 text-center space-y-3">
              <LogIn size={28} className="mx-auto text-slate-700" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                เข้าสู่ระบบเพื่อจัดการประกาศของคุณ
              </h3>
              <button
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                <LogIn size={14} /> {isLoggingIn ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบด้วย Google"}
              </button>
            </div>
          ) : viewMode === "map" ? null : visiblePosts.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {visiblePosts.map((post, idx) => {
                  const isReunited = post.status === "reunited";
                  const isLost = post.type === "lost";
                  const cardMatches = !isReunited ? findMatchingLostFoundPosts(post, posts) : [];
                  return (
                    <article
                      key={post.id}
                      className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:border-slate-300 transition-colors group flex flex-col"
                    >
                      {/* Clickable Header + Photo wrapped in Next.js Link (valid HTML, prefetched) */}
                      <Link href={`/find/${post.id}`} prefetch={true} className="block">
                        {/* IG Post Header */}
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                isReunited
                                  ? "bg-emerald-500"
                                  : isLost
                                    ? "bg-rose-500"
                                    : "bg-sky-500"
                              }`}
                            />
                            <div className="min-w-0">
                              <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                                {post.petName || getPetFallbackLabel(post.type, post.species)}
                              </h3>
                              <p className="text-[11px] text-slate-500 truncate">
                                {post.province ? `จ.${post.province}` : "จ.มหาสารคาม"}
                                {post.area ? ` • ${post.area}` : ""}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              isReunited
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : isLost
                                  ? "bg-rose-50 text-rose-600 border border-rose-200/70"
                                  : "bg-sky-50 text-sky-700 border border-sky-200/70"
                            }`}
                          >
                            {isReunited ? "กลับบ้านแล้ว" : isLost ? "หาย" : "ตามหาเจ้าของ"}
                          </span>
                        </div>

                        {/* IG Post Photo */}
                        <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden border-y border-slate-100">
                          {post.imageUrl ? (
                            <>
                              <img
                                src={post.imageUrl}
                                alt=""
                                aria-hidden="true"
                                loading={idx < 3 ? "eager" : "lazy"}
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 opacity-35"
                              />
                              <img
                                src={post.imageUrl}
                                alt={post.petName || post.species}
                                loading={idx < 3 ? "eager" : "lazy"}
                                decoding="async"
                                className="relative w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                              />
                            </>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 bg-slate-50">
                              {post.species === "แมว" ? (
                                <Cat size={40} />
                              ) : post.species === "นก" ? (
                                <Bird size={40} />
                              ) : post.species === "สุนัข" ? (
                                <Dog size={40} />
                              ) : (
                                <PawPrint size={40} />
                              )}
                            </div>
                          )}
                        </div>
                      </Link>

                      {/* IG Action Icons Row (sibling of Link, no nested <a>) */}
                      <div className="px-3.5 pt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-slate-700">
                          {post.sourceUrl && !(post.contactPhone && /\d{6,}/.test(post.contactPhone)) ? (
                            <a
                              href={post.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="ดูโพสต์ต้นทางบน Facebook"
                              className="inline-flex items-center gap-1 text-[#1877F2] hover:text-[#166fe5] transition"
                            >
                              <ExternalLink size={18} strokeWidth={1.9} />
                            </a>
                          ) : (
                            <a
                              href={`tel:${post.contactPhone}`}
                              title={`โทร ${post.contactPhone}`}
                              className="inline-flex items-center gap-1 hover:text-mint-600 transition"
                            >
                              <Phone size={18} strokeWidth={1.9} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDownloadPoster(post)}
                            title="โหลด Poster แชร์"
                            className="inline-flex items-center gap-1 hover:text-slate-950 transition cursor-pointer"
                          >
                            <Download size={18} strokeWidth={1.9} />
                          </button>
                          <Link
                            href={`/find/${post.id}`}
                            prefetch={true}
                            title="ดูรายละเอียด & แจ้งเบาะแส"
                            className="inline-flex items-center gap-1 hover:text-slate-950 transition"
                          >
                            <MessageCircle size={18} strokeWidth={1.9} />
                            {(post.sightingsCount || 0) > 0 && (
                              <span className="text-xs font-semibold tabular-nums">
                                {post.sightingsCount}
                              </span>
                            )}
                          </Link>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {sortNearMe &&
                            userCoords &&
                            typeof post.lat === "number" &&
                            typeof post.lng === "number" && (
                              <span className="text-[11px] font-bold text-mint-700">
                                {haversineDistanceKm(userCoords.lat, userCoords.lng, post.lat, post.lng).toFixed(1)} กม.
                              </span>
                            )}
                          {post.reward && !isReunited && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800">
                              สินน้ำใจ {post.reward}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleShareNative(post)}
                            title="แชร์"
                            className="text-slate-600 hover:text-slate-900 transition cursor-pointer"
                          >
                            <Share2 size={17} strokeWidth={1.9} />
                          </button>
                        </div>
                      </div>

                      {/* IG Caption */}
                      <div className="px-3.5 pt-2 pb-3 space-y-1 text-xs flex-1 flex flex-col justify-between">
                        <Link href={`/find/${post.id}`} prefetch={true} className="block space-y-1">
                          <p className="text-slate-800 line-clamp-2 leading-relaxed">
                            <span className="font-bold mr-1.5">
                              {post.species}
                              {post.breed ? ` (${post.breed})` : ""}
                            </span>
                            <span className="text-slate-600">
                              {[post.color, post.location, post.details].filter(Boolean).join(" • ")}
                            </span>
                          </p>

                          <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-400">
                            <span className="tabular-nums">{formatThaiDate(post.eventDate)}</span>
                            {cardMatches.length > 0 && (
                              <span className="text-amber-700 font-semibold">
                                คล้ายกัน {cardMatches.length} เคส
                              </span>
                            )}
                          </div>
                        </Link>

                        {typeFilter === "mine" &&
                          currentUser &&
                          post.authorUid === currentUser.uid && (
                            <div className="pt-2 mt-1 border-t border-slate-100 flex items-center justify-end gap-1.5">
                              <Link
                                href={`/find/post?editId=${post.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                              >
                                <Edit size={11} /> แก้ไข
                              </Link>
                              {post.status !== "reunited" && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkReunited(post)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold"
                                >
                                  <CheckCircle2 size={11} /> กลับบ้านแล้ว
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeletePost(post)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                              >
                                <Trash2 size={11} /> ลบ
                              </button>
                            </div>
                          )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {filteredPosts.length > visibleCount && (
                <div className="flex justify-center pt-2">
                  <button
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="px-5 py-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors"
                  >
                    โหลดเพิ่มเติม ({filteredPosts.length - visibleCount})
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-10 text-center space-y-3">
              <Heart size={28} className="mx-auto text-slate-400" />
              <p className="text-sm font-bold text-slate-800">ยังไม่มีประกาศในหมวดหมู่นี้</p>
              <div className="flex justify-center gap-2 pt-1">
                <Link
                  href="/find/post?type=lost"
                  className="px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold"
                >
                  แจ้งสัตว์หาย
                </Link>
                <Link
                  href="/find/post?type=found"
                  className="px-4 py-2 rounded-full bg-slate-100 text-slate-800 text-xs font-bold"
                >
                  ตามหาเจ้าของ
                </Link>
              </div>
            </div>
          )}

          {/* Compact Collapsible 24h Guide */}
          {viewMode === "grid" && (typeFilter === "all" || typeFilter === "lost") && (
            <details className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <summary className="list-none cursor-pointer px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-mint-600 text-white text-[10px] font-extrabold shrink-0">
                    <Zap size={10} /> คู่มือ 24 ชม.
                  </span>
                  <span className="truncate">4 ขั้นตอนตามหาหมา-แมวหาย ให้เจอไว!</span>
                </span>
                <span className="text-[11px] text-mint-700 font-semibold shrink-0 group-open:hidden">
                  กดอ่าน ▾
                </span>
                <span className="text-[11px] text-slate-400 font-semibold shrink-0 hidden group-open:inline">
                  ซ่อน ▴
                </span>
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100">
                  <p className="font-extrabold text-slate-900">1. ลงประกาศ + ปักหมุด</p>
                  <p className="text-slate-600 mt-0.5">ลงรูปเห็นหน้าชัด + ปักหมุดจุดหายล่าสุดทันที</p>
                </div>
                <div className="p-3 rounded-xl bg-mint-50/60 border border-mint-100">
                  <p className="font-extrabold text-slate-900">2. โหลด Poster แชร์</p>
                  <p className="text-slate-600 mt-0.5">กดปุ่ม Poster ส่งเข้ากลุ่ม FB และ LINE ชุมชน</p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100">
                  <p className="font-extrabold text-slate-900">3. เดินหาตอนกลางคืน</p>
                  <p className="text-slate-600 mt-0.5">แมวมักซ่อน 50–100 ม. วางทราย/ของคุ้นกลิ่นหน้าบ้าน</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="font-extrabold text-slate-900">4. แจ้งคลินิกใกล้บ้าน</p>
                  <p className="text-slate-600 mt-0.5">ส่งรูปให้คลินิกสัตว์ &amp; ร้านอาบน้ำช่วยสังเกต</p>
                </div>
              </div>
            </details>
          )}

          {/* Minimal Footer SEO Internal Links */}
          {viewMode === "grid" && (
            <div className="pt-2 border-t border-slate-200/70 space-y-2 text-[11px] text-slate-400">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-slate-500">คู่มือตามหาสัตว์หาย:</span>
                <Link href="/find/guide/lost-cat" className="text-mint-700 font-semibold hover:underline">
                  แมวหายทำยังไง? (7 วิธี)
                </Link>
                <Link href="/find/guide/lost-dog" className="text-mint-700 font-semibold hover:underline">
                  หมาหายทำยังไง? (6 ขั้นตอน)
                </Link>
                <Link href="/find/province" className="font-semibold text-slate-600 hover:text-mint-700 hover:underline">
                  ดูครบ 77 จังหวัด →
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-slate-500">พื้นที่ยอดนิยม:</span>
                {[
                  "กรุงเทพมหานคร",
                  "มหาสารคาม",
                  "ขอนแก่น",
                  "เชียงใหม่",
                  "นครราชสีมา",
                  "ชลบุรี",
                  "นนทบุรี",
                  "ปทุมธานี",
                  "สมุทรปราการ",
                  "ภูเก็ต",
                  "สงขลา",
                  "อุดรธานี",
                  "อุบลราชธานี",
                  "ระยอง",
                ].map((pv) => (
                  <Link
                    key={pv}
                    href={`/find/province/${encodeURIComponent(pv)}`}
                    className="hover:text-mint-700 hover:underline transition"
                  >
                    หมา-แมวหาย {pv}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {viewMode === "grid" && <CoffeeSupportBanner />}
        </main>
      </div>

      {/* Mobile Bottom Tabs Menu */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => {
            setViewMode("grid");
            if (typeFilter === "mine") setTypeFilter("all");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[11px] font-bold transition-all ${
            viewMode === "grid" && typeFilter !== "mine"
              ? "text-white bg-slate-900"
              : "text-slate-500 hover:bg-slate-50"
          }`}
        >
          <LayoutGrid size={18} />
          <span>หน้าหลัก</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode("map");
            if (typeFilter === "mine") setTypeFilter("all");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[11px] font-bold transition-all ${
            viewMode === "map"
              ? "text-white bg-slate-900"
              : "text-slate-500 hover:bg-slate-50"
          }`}
        >
          <MapIcon size={18} />
          <span>แผนที่</span>
        </button>

        <Link
          href="/find/post"
          className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[11px] font-bold text-mint-700 bg-mint-50 hover:bg-mint-100"
        >
          <Plus size={18} />
          <span>แจ้งหาย/พบ</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            setViewMode("grid");
            setTypeFilter("mine");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[11px] font-bold transition-all ${
            viewMode === "grid" && typeFilter === "mine"
              ? "text-white bg-slate-900"
              : "text-slate-500 hover:bg-slate-50"
          }`}
        >
          <ClipboardList size={18} />
          <span>ประกาศฉัน</span>
        </button>
      </nav>

      {/* Two-Way Reunite Confirmation Modal (for My Posts) */}
      {reuniteTargetPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setReuniteTargetPost(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-mint-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-mint-600 to-emerald-600 text-white flex items-center justify-between">
              <h3 className="text-base font-extrabold flex items-center gap-1.5">
                <CheckCircle2 size={18} /> ยืนยันน้องกลับบ้านแล้ว
              </h3>
              <button
                onClick={() => setReuniteTargetPost(null)}
                className="p-1 text-white/80 hover:text-white rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmReunite} className="p-5 space-y-4 text-sm">
              {reuniteHelpers.length > 0 ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    ใครช่วยพาน้องกลับบ้าน? (ผู้ช่วยจะได้รับ +30 แต้ม Pet Hero)
                  </label>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {reuniteHelpers.map((h) => (
                      <label
                        key={h.uid}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                          selectedHelperUid === h.uid
                            ? "border-mint-500 bg-mint-50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="helper"
                          value={h.uid}
                          checked={selectedHelperUid === h.uid}
                          onChange={() => setSelectedHelperUid(h.uid)}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{h.name}</p>
                          <p className="text-[11px] text-slate-500">{h.role}</p>
                        </div>
                      </label>
                    ))}
                    <label
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                        selectedHelperUid === ""
                          ? "border-mint-500 bg-mint-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="helper"
                        value=""
                        checked={selectedHelperUid === ""}
                        onChange={() => setSelectedHelperUid("")}
                      />
                      <span className="text-xs font-semibold text-slate-600">
                        เดินหาเจอเอง / ไม่ระบุผู้ช่วย
                      </span>
                    </label>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  ยินดีด้วยครับ! กดยืนยันเพื่อเปลี่ยนสถานะประกาศเป็น “กลับบ้านแล้ว”
                </p>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ข้อความขอบคุณ / เล่าเรื่องราวดีๆ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={reunionNote}
                  onChange={(e) => setReunionNote(e.target.value)}
                  placeholder="เช่น เจอน้องแอบอยู่ใต้รถข้างบ้าน ขอบคุณทุกคนครับ"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReuniteTargetPost(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isConfirmingReunite}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-mint-600 to-emerald-600 hover:from-mint-700 hover:to-emerald-700 disabled:opacity-60"
                >
                  {isConfirmingReunite ? "กำลังบันทึก..." : "ยืนยันกลับบ้านแล้ว"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
