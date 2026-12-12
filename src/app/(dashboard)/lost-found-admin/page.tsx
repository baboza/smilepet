"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
  increment,
} from "firebase/firestore";
import {
  Search,
  Plus,
  MapPin,
  Calendar,
  Phone,
  CheckCircle2,
  Heart,
  X,
  Edit3,
  Trash2,
  ExternalLink,
  Download,
  Eye,
  RotateCcw,
  Award,
  AlertTriangle,
  PawPrint,
  Upload,
  RefreshCw,
  AlertCircle,
  Cat,
  Dog,
  Bird,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { WebTrafficWidget } from "@/components/analytics/WebTrafficWidget";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import {
  compressImageFile,
  formatThaiDate,
  generateLostFoundPoster,
  getPetHeroRank,
  type LostFoundPost,
  type LostFoundSighting,
  type PetHeroProfile,
} from "@/lib/lostFoundUtils";

type LostFoundType = "lost" | "found";
type PetSpecies = "สุนัข" | "แมว" | "นก" | "อื่นๆ";

const QUERY_KEY_ADMIN_POSTS = ["admin-lost-found-posts"] as const;
const QUERY_KEY_ADMIN_HEROES = ["admin-pet-heroes"] as const;

async function fetchAdminLostFoundPosts(): Promise<LostFoundPost[]> {
  const snap = await getDocs(
    query(collection(db, "lost_found_posts"), orderBy("createdAt", "desc"), limit(200))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as LostFoundPost);
}

async function fetchAdminPetHeroes(): Promise<PetHeroProfile[]> {
  const snap = await getDocs(
    query(collection(db, "pet_heroes"), orderBy("points", "desc"), limit(100))
  );
  return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as any) }) as PetHeroProfile);
}

export default function LostFoundAdminPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"posts" | "heroes">("posts");

  // Queries
  const {
    data: posts = [],
    isLoading: loadingPosts,
    isFetching: fetchingPosts,
  } = useQuery({
    queryKey: QUERY_KEY_ADMIN_POSTS,
    queryFn: fetchAdminLostFoundPosts,
    staleTime: 1000 * 60 * 2,
  });

  const { data: heroes = [], isLoading: loadingHeroes } = useQuery({
    queryKey: QUERY_KEY_ADMIN_HEROES,
    queryFn: fetchAdminPetHeroes,
    staleTime: 1000 * 60 * 2,
  });

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "lost" | "found" | "reunited">("all");
  const [speciesFilter, setSpeciesFilter] = useState<"all" | PetSpecies>("all");
  const [provinceFilter, setProvinceFilter] = useState<string>("all");

  // Sighting / Detail Modal
  const [detailPost, setDetailPost] = useState<LostFoundPost | null>(null);
  const [sightings, setSightings] = useState<LostFoundSighting[]>([]);
  const [loadingSightings, setLoadingSightings] = useState(false);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<LostFoundPost | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [postType, setPostType] = useState<LostFoundType>("lost");
  const [petName, setPetName] = useState("");
  const [species, setSpecies] = useState<PetSpecies>("แมว");
  const [breed, setBreed] = useState("");
  const [color, setColor] = useState("");
  const [gender, setGender] = useState<string>("ไม่ทราบ");
  const [province, setProvince] = useState("มหาสารคาม");
  const [area, setArea] = useState("");
  const [location, setLocation] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [details, setDetails] = useState("");
  const [reward, setReward] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");

  // Stats
  const stats = useMemo(() => {
    const activeLost = posts.filter((p) => p.type === "lost" && p.status !== "reunited").length;
    const activeFound = posts.filter((p) => p.type === "found" && p.status !== "reunited").length;
    const reunited = posts.filter((p) => p.status === "reunited").length;
    return { activeLost, activeFound, reunited, total: posts.length };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter === "lost" && (p.type !== "lost" || p.status === "reunited")) return false;
      if (statusFilter === "found" && (p.type !== "found" || p.status === "reunited")) return false;
      if (statusFilter === "reunited" && p.status !== "reunited") return false;
      if (speciesFilter !== "all" && p.species !== speciesFilter) return false;
      if (provinceFilter !== "all" && p.province !== provinceFilter) return false;

      if (!q) return true;
      const hay = [
        p.petName,
        p.breed,
        p.color,
        p.province,
        p.area,
        p.location,
        p.contactName,
        p.contactPhone,
        p.details,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [posts, searchTerm, statusFilter, speciesFilter, provinceFilter]);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_POSTS });
    queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_HEROES });
  };

  const openDetailModal = async (post: LostFoundPost) => {
    setDetailPost(post);
    setSightings([]);
    setLoadingSightings(true);
    try {
      const snap = await getDocs(
        query(collection(db, "lost_found_sightings"), where("postId", "==", post.id))
      );
      const list = snap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as any) }) as LostFoundSighting
      );
      list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      setSightings(list);
    } catch (err) {
      console.error("Load sightings error:", err);
    } finally {
      setLoadingSightings(false);
    }
  };

  const handleDeleteSighting = async (postId: string, sightingId: string) => {
    if (!window.confirm("ต้องการลบเบาะแสนี้ใช่หรือไม่?")) return;
    try {
      await deleteDoc(doc(db, "lost_found_sightings", sightingId));
      await updateDoc(doc(db, "lost_found_posts", postId), {
        sightingsCount: increment(-1),
      });
      setSightings((prev) => prev.filter((s) => s.id !== sightingId));
      queryClient.setQueryData<LostFoundPost[]>(QUERY_KEY_ADMIN_POSTS, (old = []) =>
        old.map((p) =>
          p.id === postId
            ? { ...p, sightingsCount: Math.max(0, (p.sightingsCount || 1) - 1) }
            : p
        )
      );
    } catch (err) {
      console.error("Delete sighting error:", err);
      alert("ลบเบาะแสไม่สำเร็จ");
    }
  };

  const handleToggleStatus = async (post: LostFoundPost) => {
    const nextStatus = post.status === "reunited" ? "active" : "reunited";
    const label =
      nextStatus === "reunited"
        ? `ยืนยันเปลี่ยนสถานะ "${post.petName || post.species}" เป็น กลับบ้านแล้ว?`
        : `ยืนยันเปิดประกาศ "${post.petName || post.species}" อีกครั้ง?`;
    if (!window.confirm(label)) return;

    try {
      await updateDoc(doc(db, "lost_found_posts", post.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      queryClient.setQueryData<LostFoundPost[]>(QUERY_KEY_ADMIN_POSTS, (old = []) =>
        old.map((p) => (p.id === post.id ? { ...p, status: nextStatus } : p))
      );
      if (detailPost?.id === post.id) {
        setDetailPost({ ...detailPost, status: nextStatus });
      }
    } catch (err) {
      console.error("Status toggle error:", err);
      alert("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  const handleDeletePost = async (post: LostFoundPost) => {
    if (
      !window.confirm(
        `ต้องการลบประกาศ "${post.petName || post.species}" (${post.province}) ถาวรใช่หรือไม่?`
      )
    )
      return;
    try {
      const sSnap = await getDocs(
        query(collection(db, "lost_found_sightings"), where("postId", "==", post.id))
      );
      await Promise.all(sSnap.docs.map((d) => deleteDoc(d.ref)));
      await deleteDoc(doc(db, "lost_found_posts", post.id));
      queryClient.setQueryData<LostFoundPost[]>(QUERY_KEY_ADMIN_POSTS, (old = []) =>
        old.filter((p) => p.id !== post.id)
      );
      if (detailPost?.id === post.id) setDetailPost(null);
    } catch (err) {
      console.error("Delete post error:", err);
      alert("ลบประกาศไม่สำเร็จ");
    }
  };

  const openCreateModal = () => {
    setEditingPost(null);
    setPostType("lost");
    setPetName("");
    setSpecies("แมว");
    setBreed("");
    setColor("");
    setGender("ไม่ทราบ");
    setProvince("มหาสารคาม");
    setArea("");
    setLocation("");
    setEventDate(new Date().toISOString().split("T")[0]);
    setDetails("");
    setReward("");
    setContactName("");
    setContactPhone("");
    setPhotoFile(null);
    setPhotoPreview("");
    setFormOpen(true);
  };

  const openEditModal = (post: LostFoundPost) => {
    setEditingPost(post);
    setPostType(post.type);
    setPetName(post.petName || "");
    setSpecies(post.species || "แมว");
    setBreed(post.breed || "");
    setColor(post.color || "");
    setGender(post.gender || "ไม่ทราบ");
    setProvince(post.province || "มหาสารคาม");
    setArea(post.area || "");
    setLocation(post.location || "");
    setEventDate(post.eventDate || new Date().toISOString().split("T")[0]);
    setDetails(post.details || "");
    setReward(post.reward || "");
    setContactName(post.contactName || "");
    setContactPhone(post.contactPhone || "");
    setPhotoFile(null);
    setPhotoPreview(post.imageUrl || "");
    setFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || !contactPhone.trim()) {
      alert("กรุณากรอกจุดสังเกตที่หาย/พบ และเบอร์ติดต่อ");
      return;
    }
    setIsSaving(true);
    try {
      let imageUrl = photoPreview || "";
      if (photoFile) {
        const compressed = await compressImageFile(photoFile, 960, 0.78);
        imageUrl = await uploadImage(compressed, `lost_found/${Date.now()}_${compressed.name}`);
      }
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
        eventDate,
        details: details.trim(),
        reward: postType === "lost" ? reward.trim() : "",
        contactName: contactName.trim() || "ติดต่อคลินิก / ผู้แจ้ง",
        contactPhone: contactPhone.trim(),
        imageUrl,
        updatedAt: nowIso,
      };

      if (editingPost) {
        await updateDoc(doc(db, "lost_found_posts", editingPost.id), payload);
        queryClient.setQueryData<LostFoundPost[]>(QUERY_KEY_ADMIN_POSTS, (old = []) =>
          old.map((p) => (p.id === editingPost.id ? { ...p, ...payload } : p))
        );
      } else {
        const docRef = await addDoc(collection(db, "lost_found_posts"), {
          ...payload,
          status: "active",
          sightingsCount: 0,
          createdByAdmin: true,
          createdAt: nowIso,
        });
        const created: LostFoundPost = {
          id: docRef.id,
          ...payload,
          status: "active",
          sightingsCount: 0,
          createdAt: nowIso,
        };
        queryClient.setQueryData<LostFoundPost[]>(QUERY_KEY_ADMIN_POSTS, (old = []) => [
          created,
          ...old,
        ]);
      }
      setFormOpen(false);
    } catch (err) {
      console.error("Save lost-found admin error:", err);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPoster = async (post: LostFoundPost) => {
    try {
      await generateLostFoundPoster(post);
    } catch (err) {
      console.error("Poster error:", err);
      alert("สร้าง Poster ไม่สำเร็จ");
    }
  };

  const handleAdjustHeroPoints = async (hero: PetHeroProfile, delta: number) => {
    const nextPoints = Math.max(0, (hero.points || 0) + delta);
    try {
      await updateDoc(doc(db, "pet_heroes", hero.uid), {
        points: nextPoints,
        updatedAt: new Date().toISOString(),
      });
      queryClient.setQueryData<PetHeroProfile[]>(QUERY_KEY_ADMIN_HEROES, (old = []) =>
        old.map((h) => (h.uid === hero.uid ? { ...h, points: nextPoints } : h))
      );
    } catch (err) {
      console.error("Update hero points error:", err);
      alert("อัปเดตคะแนนไม่สำเร็จ");
    }
  };

  const handleDeleteHero = async (hero: PetHeroProfile) => {
    if (!window.confirm(`ลบข้อมูล Pet Hero "${hero.displayName || hero.uid}"?`)) return;
    try {
      await deleteDoc(doc(db, "pet_heroes", hero.uid));
      queryClient.setQueryData<PetHeroProfile[]>(QUERY_KEY_ADMIN_HEROES, (old = []) =>
        old.filter((h) => h.uid !== hero.uid)
      );
    } catch (err) {
      console.error("Delete hero error:", err);
      alert("ลบข้อมูลไม่สำเร็จ");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="จัดการระบบแจ้งหาย (SmilePet Find)"
        subtitle="ตรวจสอบประกาศ แก้ไขข้อมูล ลบเบาะแสสแปม และลงประกาศแทนลูกค้าที่ติดต่อคลินิก"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={fetchingPosts}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              <RefreshCw size={14} className={fetchingPosts ? "animate-spin" : ""} />
              รีเฟรช
            </button>
            <Link
              href="/find"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <ExternalLink size={14} /> ดูหน้าเว็บจริง
            </Link>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus size={16} /> ลงประกาศใหม่
            </button>
          </div>
        }
      >
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit mt-2">
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "posts"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <PawPrint size={14} /> ประกาศแจ้งหาย / พบหลง ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("heroes")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "heroes"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Award size={14} /> ทำเนียบ Pet Heroes ({heroes.length})
          </button>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            title="กำลังตามหา (Lost)"
            value={`${stats.activeLost} เคส`}
            subtitle="ยังไม่ได้ตัวคืน"
            icon={AlertTriangle}
            colorScheme="red"
            onClick={() => {
              setActiveTab("posts");
              setStatusFilter("lost");
            }}
          />
          <StatCard
            title="พบสัตว์หลง (Found)"
            value={`${stats.activeFound} เคส`}
            subtitle="รอเจ้าของมารับ"
            icon={PawPrint}
            colorScheme="blue"
            onClick={() => {
              setActiveTab("posts");
              setStatusFilter("found");
            }}
          />
          <StatCard
            title="กลับบ้านแล้ว (Reunited)"
            value={`${stats.reunited} เคส`}
            subtitle="ปิดเคสสำเร็จ"
            icon={Heart}
            colorScheme="mint"
            onClick={() => {
              setActiveTab("posts");
              setStatusFilter("reunited");
            }}
          />
          <StatCard
            title="ประกาศทั้งหมด"
            value={`${stats.total} รายการ`}
            subtitle="ดูทั้งหมดทุกสถานะ"
            icon={CheckCircle2}
            colorScheme="purple"
            onClick={() => {
              setActiveTab("posts");
              setStatusFilter("all");
            }}
          />
        </div>

        {/* TAB 1: Posts Management */}
        {activeTab === "posts" && (
          <div className="space-y-4">
            <WebTrafficWidget />
            {/* Search & Filters */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อน้อง, พันธุ์, สี, จุดสังเกต, เบอร์โทร หรือชื่อผู้แจ้ง..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white outline-none"
                >
                  <option value="all">ทุกสถานะ</option>
                  <option value="lost">กำลังตามหา</option>
                  <option value="found">พบสัตว์หลง</option>
                  <option value="reunited">กลับบ้านแล้ว</option>
                </select>

                <select
                  value={speciesFilter}
                  onChange={(e) => setSpeciesFilter(e.target.value as any)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white outline-none"
                >
                  <option value="all">ทุกชนิดสัตว์</option>
                  <option value="สุนัข">สุนัข</option>
                  <option value="แมว">แมว</option>
                  <option value="นก">นก</option>
                  <option value="อื่นๆ">อื่นๆ</option>
                </select>

                <select
                  value={provinceFilter}
                  onChange={(e) => setProvinceFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white outline-none max-w-[160px]"
                >
                  <option value="all">ทุกจังหวัด</option>
                  {THAI_PROVINCES.map((pv) => (
                    <option key={pv} value={pv}>
                      จ.{pv}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Table / List */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              {loadingPosts ? (
                <div className="p-8 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>
              ) : filteredPosts.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-700">ไม่พบประกาศในเงื่อนไขที่เลือก</p>
                  <p className="text-xs text-slate-400">ลองล้างตัวกรองหรือค้นหาคำอื่นดูครับ</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredPosts.map((post) => {
                    const isReunited = post.status === "reunited";
                    const isLost = post.type === "lost";
                    return (
                      <div
                        key={post.id}
                        className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          {post.imageUrl ? (
                            <img
                              src={post.imageUrl}
                              alt={post.petName || post.species}
                              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-mint-600 shrink-0">
                              {post.species === "แมว" ? (
                                <Cat size={24} />
                              ) : post.species === "สุนัข" ? (
                                <Dog size={24} />
                              ) : post.species === "นก" ? (
                                <Bird size={24} />
                              ) : (
                                <PawPrint size={24} />
                              )}
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  isReunited
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isLost
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-blue-100 text-blue-700"
                                }`}
                              >
                                {isReunited ? (
                                  <>
                                    <Heart size={11} /> กลับบ้านแล้ว
                                  </>
                                ) : isLost ? (
                                  <>
                                    <AlertCircle size={11} /> สัตว์หาย
                                  </>
                                ) : (
                                  <>
                                    <PawPrint size={11} /> พบหลง
                                  </>
                                )}
                              </span>
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {post.petName || `(${post.species}ไม่ทราบชื่อ)`}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                • {post.species}
                                {post.breed ? ` • ${post.breed}` : ""}
                                {post.color ? ` • ${post.color}` : ""}
                              </span>
                              {post.reward && !isReunited && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                  สินน้ำใจ {post.reward}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={12} className="text-mint-600" />
                                จ.{post.province}
                                {post.area ? ` (${post.area})` : ""} — {post.location}
                              </span>
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <Calendar size={12} />
                                {formatThaiDate(post.eventDate)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Phone size={12} /> {post.contactName}: {post.contactPhone}
                              </span>
                              <span className="font-semibold text-slate-700">
                                เบาะแส: {post.sightingsCount || 0} รายการ
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openDetailModal(post)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Eye size={13} /> เบาะแส ({post.sightingsCount || 0})
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(post)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border ${
                              isReunited
                                ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {isReunited ? (
                              <>
                                <RotateCcw size={13} /> เปิดใหม่
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={13} /> กลับบ้านแล้ว
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(post)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Edit3 size={13} /> แก้ไข
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadPoster(post)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            title="โหลด Poster"
                          >
                            <Download size={13} />
                          </button>

                          <Link
                            href={`/find/${post.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            title="เปิดหน้าประกาศจริง"
                          >
                            <ExternalLink size={13} />
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleDeletePost(post)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700"
                            title="ลบประกาศ"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Pet Heroes Moderation */}
        {activeTab === "heroes" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            {loadingHeroes ? (
              <div className="p-8 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>
            ) : heroes.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ยังไม่มีข้อมูล Pet Hero ในระบบ
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {heroes.map((hero, idx) => {
                  const rank = getPetHeroRank(hero.points || 0);
                  return (
                    <div
                      key={hero.uid}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-slate-900">
                              {hero.displayName || hero.uid}
                            </p>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${rank.badgeClass}`}
                            >
                              {rank.emoji} {rank.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            คะแนน: <strong className="text-slate-800">{hero.points || 0}</strong> •
                            ช่วยพาน้องกลับบ้าน: {hero.reunitedCount || 0} • แจ้งเบาะแส:{" "}
                            {hero.sightingCount || 0} • แจ้งพบหลง: {hero.foundCount || 0}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustHeroPoints(hero, 10)}
                          className="px-2.5 py-1.5 rounded-xl border border-mint-200 bg-mint-50 hover:bg-mint-100 text-xs font-bold text-mint-700"
                        >
                          +10 แต้ม
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustHeroPoints(hero, -10)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                        >
                          -10 แต้ม
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHero(hero)}
                          className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sightings & Detail Modal */}
      {detailPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailPost(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {detailPost.petName || `${detailPost.species} (${detailPost.type})`}
                </h3>
                <p className="text-xs text-slate-500">
                  จ.{detailPost.province} • {detailPost.location} • วันที่{" "}
                  {formatThaiDate(detailPost.eventDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPost(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            {detailPost.details && (
              <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100">
                {detailPost.details}
              </p>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-slate-800">
                เบาะแสที่ได้รับ ({sightings.length})
              </h4>
              {loadingSightings ? (
                <p className="text-xs text-slate-400">กำลังโหลดเบาะแส...</p>
              ) : sightings.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">
                  ยังไม่มีการแจ้งเบาะแสในประกาศนี้
                </p>
              ) : (
                <div className="space-y-2.5">
                  {sightings.map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-bold text-slate-800 flex items-center gap-1">
                          <MapPin size={12} className="text-mint-600 shrink-0" />
                          <span>{s.location}</span>
                          <span className="font-normal text-slate-500">
                            • {s.reporterName || "พลเมืองดี"}
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">{s.message}</p>
                        {s.reporterPhone && (
                          <p className="text-[11px] text-mint-700 font-semibold">
                            โทร: {s.reporterPhone}
                          </p>
                        )}
                        {s.imageUrl && (
                          <img
                            src={s.imageUrl}
                            alt="Sighting"
                            className="mt-1.5 w-32 h-24 object-cover rounded-xl border border-slate-200"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSighting(detailPost.id, s.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 shrink-0"
                        title="ลบเบาะแสนี้"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Post Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSaveForm}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingPost ? "แก้ไขประกาศแจ้งหาย / พบหลง" : "ลงประกาศใหม่จากหลังบ้าน"}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPostType("lost")}
                className={`py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 ${
                  postType === "lost"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <AlertCircle size={13} /> สัตว์เลี้ยงหาย
              </button>
              <button
                type="button"
                onClick={() => setPostType("found")}
                className={`py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 ${
                  postType === "found"
                    ? "bg-mint-600 text-white border-mint-600"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <PawPrint size={13} /> พบสัตว์พลัดหลง
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อสัตว์เลี้ยง</label>
                <input
                  type="text"
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  placeholder="เช่น ถุงทอง (เว้นได้ถ้าไม่ทราบ)"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชนิดสัตว์</label>
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value as PetSpecies)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="แมว">แมว</option>
                  <option value="สุนัข">สุนัข</option>
                  <option value="นก">นก</option>
                  <option value="อื่นๆ">อื่นๆ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สายพันธุ์</label>
                <input
                  type="text"
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  placeholder="เช่น สก็อตติช / ไทย"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สีขน / ลักษณะ</label>
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="เช่น ส้มขาว มีปลอกคอสีแดง"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">จังหวัด</label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {THAI_PROVINCES.map((pv) => (
                    <option key={pv} value={pv}>
                      {pv}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">อำเภอ / เขต</label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="เช่น เมือง / กันทรวิชัย"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  จุดสังเกตที่หาย/พบล่าสุด *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="เช่น ใกล้ตลาดต้นสน / หน้า มมส."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">วันที่เกิดเหตุ</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อผู้ติดต่อ</label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="เช่น คุณบี / คลินิกสมายเพ็ท"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เบอร์โทร *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="09x-xxx-xxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            {postType === "lost" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สินน้ำใจ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  placeholder="เช่น 1,000 บาท"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">รายละเอียดเพิ่มเติม</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="นิสัย ลักษณะเด่น ตำหนิ หรือข้อมูลเพิ่มเติม..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">รูปภาพน้อง</label>
              <div className="flex items-center gap-3">
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                  />
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                  <Upload size={14} /> เลือกรูปภาพ
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setPhotoFile(f);
                        setPhotoPreview(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {isSaving ? "กำลังบันทึก..." : editingPost ? "บันทึกการแก้ไข" : "ลงประกาศทันที"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
