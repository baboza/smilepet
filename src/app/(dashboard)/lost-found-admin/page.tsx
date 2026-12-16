"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  getDocs,
  addDoc,
  setDoc,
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
  Users,
  ShieldCheck,
  Ban,
  UserCheck,
  Mail,
  FileText,
  Navigation,
  Map as MapIcon,
  Sparkles,
} from "lucide-react";

const LostFoundMap = dynamic(() => import("@/components/lost-found/LostFoundMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-52 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      กำลังโหลดแผนที่...
    </div>
  ),
});

async function geocodeAdminLocation(
  locationText: string,
  areaText: string,
  provinceName: string
): Promise<{ lat: number; lng: number } | null> {
  const fullLoc = [locationText.trim(), areaText.trim()].filter(Boolean).join(" ");
  const queries = [
    fullLoc ? `${fullLoc} ${provinceName} ประเทศไทย` : null,
    `${provinceName} ประเทศไทย`,
  ].filter(Boolean) as string[];

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=th&q=${encodeURIComponent(q)}`,
        { signal: controller.signal, headers: { "Accept-Language": "th" } }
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
      // Fallback to next query
    }
  }
  return null;
}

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
  parseLostFoundText,
  type LostFoundPost,
  type LostFoundSighting,
  type LostFoundUserProfile,
  type PetHeroProfile,
} from "@/lib/lostFoundUtils";

type LostFoundType = "lost" | "found";
type PetSpecies = "สุนัข" | "แมว" | "นก" | "อื่นๆ";

interface MergedAdminUser extends LostFoundUserProfile {
  postCount: number;
  activePostCount: number;
  reunitedCount: number;
  heroPoints: number;
  isSavedDoc: boolean;
}

const QUERY_KEY_ADMIN_POSTS = ["admin-lost-found-posts"] as const;
const QUERY_KEY_ADMIN_HEROES = ["admin-pet-heroes"] as const;
const QUERY_KEY_ADMIN_USERS = ["admin-lost-found-users"] as const;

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

async function fetchAdminLostFoundUsers(): Promise<LostFoundUserProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "lost_found_users"), orderBy("lastLoginAt", "desc"), limit(300))
    );
    return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as any) }) as LostFoundUserProfile);
  } catch (err) {
    console.warn("fetchAdminLostFoundUsers fallback:", err);
    return [];
  }
}

export default function LostFoundAdminPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"posts" | "users" | "heroes">("posts");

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

  const { data: savedUsers = [], isLoading: loadingUsers } = useQuery({
    queryKey: QUERY_KEY_ADMIN_USERS,
    queryFn: fetchAdminLostFoundUsers,
    staleTime: 1000 * 60 * 2,
  });

  // User Filters
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState<
    "all" | "active" | "suspended" | "verified_volunteer"
  >("all");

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
  const [sourceUrl, setSourceUrl] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState("");
  const [searchingMap, setSearchingMap] = useState(false);
  const [mapSearchResults, setMapSearchResults] = useState<
    { displayName: string; lat: number; lng: number }[]
  >([]);
  const [photos, setPhotos] = useState<{ file?: File; url: string }[]>([]);
  const [primaryPhotoIdx, setPrimaryPhotoIdx] = useState(0);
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
        ? `ดึงข้อมูลอัตโนมัติแล้ว (${filled.join(", ")})`
        : "ไม่พบข้อมูลที่ดึงได้ ลองพิมพ์เพิ่มชื่อ/จังหวัด/เบอร์โทร แล้วกดอีกครั้ง"
    );
  };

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
        p.authorUid,
        p.details,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [posts, searchTerm, statusFilter, speciesFilter, provinceFilter]);

  const mergedUsers = useMemo<MergedAdminUser[]>(() => {
    const map = new Map<string, MergedAdminUser>();

    for (const u of savedUsers) {
      map.set(u.uid, {
        ...u,
        displayName: u.displayName || u.email || "ผู้ใช้งาน",
        status: u.status || "active",
        role: u.role || "member",
        postCount: 0,
        activePostCount: 0,
        reunitedCount: 0,
        heroPoints: 0,
        isSavedDoc: true,
      });
    }

    for (const p of posts) {
      if (!p.authorUid) continue;
      const existing = map.get(p.authorUid);
      if (existing) {
        existing.postCount += 1;
        if (p.status === "reunited") existing.reunitedCount += 1;
        else existing.activePostCount += 1;
        if (!existing.phone && p.contactPhone) existing.phone = p.contactPhone;
        if (existing.displayName === "ผู้ใช้งาน" && p.contactName) {
          existing.displayName = p.contactName;
        }
        if (!existing.lastLoginAt && p.createdAt) existing.lastLoginAt = p.createdAt;
      } else {
        map.set(p.authorUid, {
          uid: p.authorUid,
          displayName: p.contactName || "ผู้แจ้งประกาศ",
          phone: p.contactPhone || "",
          role: "member",
          status: "active",
          lastLoginAt: p.createdAt,
          postCount: 1,
          activePostCount: p.status === "reunited" ? 0 : 1,
          reunitedCount: p.status === "reunited" ? 1 : 0,
          heroPoints: 0,
          isSavedDoc: false,
        });
      }
    }

    for (const h of heroes) {
      const existing = map.get(h.uid);
      if (existing) {
        existing.heroPoints = h.points || 0;
        if (!existing.photoURL && h.photoURL) existing.photoURL = h.photoURL;
      } else {
        map.set(h.uid, {
          uid: h.uid,
          displayName: h.displayName || "Pet Hero",
          photoURL: h.photoURL,
          role: "member",
          status: "active",
          lastLoginAt: h.updatedAt,
          postCount: 0,
          activePostCount: 0,
          reunitedCount: h.reunitedCount || 0,
          heroPoints: h.points || 0,
          isSavedDoc: false,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const ta = a.lastLoginAt || "";
      const tb = b.lastLoginAt || "";
      return tb.localeCompare(ta);
    });
  }, [savedUsers, posts, heroes]);

  const filteredUsers = useMemo(() => {
    const q = userSearchTerm.trim().toLowerCase();
    return mergedUsers.filter((u) => {
      if (userStatusFilter === "active" && u.status === "suspended") return false;
      if (userStatusFilter === "suspended" && u.status !== "suspended") return false;
      if (userStatusFilter === "verified_volunteer" && u.role !== "verified_volunteer") return false;
      if (!q) return true;
      const hay = [u.displayName, u.email, u.phone, u.uid, u.note, u.banReason]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [mergedUsers, userSearchTerm, userStatusFilter]);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_POSTS });
    queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_HEROES });
    queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_USERS });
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
    setEventDate(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date())
    );
    setDetails("");
    setReward("");
    setContactName("");
    setContactPhone("");
    setSourceUrl("");
    setLat(null);
    setLng(null);
    setShowMapPicker(false);
    setMapSearchQuery("");
    setMapSearchResults([]);
    setPhotos([]);
    setPrimaryPhotoIdx(0);
    setSmartPasteText("");
    setSmartPasteStatus(null);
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
    setContactPhone(post.contactPhone === "ติดต่อผ่านโพสต์ต้นทาง" ? "" : post.contactPhone || "");
    setSourceUrl(post.sourceUrl || "");
    setLat(typeof post.lat === "number" ? post.lat : null);
    setLng(typeof post.lng === "number" ? post.lng : null);
    setShowMapPicker(false);
    setMapSearchQuery("");
    setMapSearchResults([]);
    const existingPhotos = Array.from(
      new Set([post.imageUrl, ...(post.imageUrls || [])].filter(Boolean))
    );
    setPhotos(existingPhotos.map((url) => ({ url })));
    setPrimaryPhotoIdx(0);
    setSmartPasteText("");
    setSmartPasteStatus(null);
    setFormOpen(true);
  };

  const handleSearchMapPlace = async () => {
    const q = mapSearchQuery.trim() || [location.trim(), area.trim(), province].filter(Boolean).join(" ");
    if (!q) return;
    setSearchingMap(true);
    setMapSearchResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=th&q=${encodeURIComponent(q)}`,
        { headers: { "Accept-Language": "th" } }
      );
      if (!res.ok) throw new Error("search failed");
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data
          .map((item: any) => ({
            displayName: String(item.display_name || ""),
            lat: Number(Number(item.lat).toFixed(6)),
            lng: Number(Number(item.lon).toFixed(6)),
          }))
          .filter((r: any) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
        setMapSearchResults(mapped);
        if (mapped[0]) {
          setLat(mapped[0].lat);
          setLng(mapped[0].lng);
          setShowMapPicker(true);
        }
      } else {
        alert("ไม่พบสถานที่นี้ ลองพิมพ์ชื่อสั้นลงหรือระบุชื่อถนน/จังหวัดเพิ่มครับ");
      }
    } catch {
      alert("ค้นหาพิกัดไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSearchingMap(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || (!contactPhone.trim() && !sourceUrl.trim())) {
      alert("กรุณากรอกจุดสังเกตที่หาย/พบ และระบุเบอร์ติดต่อ หรือ ลิงก์โพสต์ต้นทาง Facebook อย่างน้อย 1 อย่าง");
      return;
    }
    setIsSaving(true);
    try {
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
      const imageUrl = uploadedUrls[0] || "";
      const nowIso = new Date().toISOString();
      const cleanSourceUrl = sourceUrl.trim();
      const cleanPhone = contactPhone.trim();
      let finalLat = lat;
      let finalLng = lng;
      if (finalLat === null || finalLng === null) {
        const geo = await geocodeAdminLocation(location, area, province);
        if (geo) {
          finalLat = geo.lat;
          finalLng = geo.lng;
        }
      }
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
        lat: finalLat,
        lng: finalLng,
        eventDate,
        details: details.trim(),
        reward: postType === "lost" ? reward.trim() : "",
        contactName: contactName.trim() || (cleanSourceUrl ? "โพสต์สาธารณะ (Facebook)" : "ติดต่อคลินิก / ผู้แจ้ง"),
        contactPhone: cleanPhone || "ติดต่อผ่านโพสต์ต้นทาง",
        sourceUrl: cleanSourceUrl,
        imageUrl,
        imageUrls: uploadedUrls,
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
        fetch("/api/lost-found/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "new_post", postId: docRef.id }),
        }).catch(() => null);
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
      await fetch("/api/lost-found?fresh=1").catch(() => null);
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

  const handleToggleSuspendUser = async (user: MergedAdminUser) => {
    const isSuspending = user.status !== "suspended";
    let banReason = "";
    if (isSuspending) {
      const input = window.prompt(
        `ระบุเหตุผลในการระงับบัญชี "${user.displayName}" (เว้นว่างได้):`,
        user.banReason || "ลงประกาศสแปมหรือไม่เหมาะสม"
      );
      if (input === null) return;
      banReason = input.trim();
    } else {
      if (!window.confirm(`ปลดระงับการใช้งานให้ "${user.displayName}"?`)) return;
    }

    const nowIso = new Date().toISOString();
    const nextStatus: "active" | "suspended" = isSuspending ? "suspended" : "active";
    try {
      await setDoc(
        doc(db, "lost_found_users", user.uid),
        {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email || "",
          photoURL: user.photoURL || "",
          phone: user.phone || "",
          role: user.role || "member",
          status: nextStatus,
          banReason: isSuspending ? banReason : "",
          lastLoginAt: user.lastLoginAt || nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_USERS });
    } catch (err) {
      console.error("Toggle suspend user error:", err);
      alert("อัปเดตสถานะผู้ใช้ไม่สำเร็จ (โปรดตรวจสอบว่าเผยแพร่ Firestore Rules สำหรับ lost_found_users แล้ว)");
    }
  };

  const handleToggleVerifyVolunteer = async (user: MergedAdminUser) => {
    const nextRole: "member" | "verified_volunteer" =
      user.role === "verified_volunteer" ? "member" : "verified_volunteer";
    const nowIso = new Date().toISOString();
    try {
      await setDoc(
        doc(db, "lost_found_users", user.uid),
        {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email || "",
          photoURL: user.photoURL || "",
          phone: user.phone || "",
          role: nextRole,
          status: user.status || "active",
          lastLoginAt: user.lastLoginAt || nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_USERS });
    } catch (err) {
      console.error("Toggle volunteer role error:", err);
      alert("อัปเดตบทบาทผู้ใช้ไม่สำเร็จ");
    }
  };

  const handleEditUserNote = async (user: MergedAdminUser) => {
    const input = window.prompt(`หมายเหตุแอดมินสำหรับ "${user.displayName}":`, user.note || "");
    if (input === null) return;
    const nowIso = new Date().toISOString();
    try {
      await setDoc(
        doc(db, "lost_found_users", user.uid),
        {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email || "",
          photoURL: user.photoURL || "",
          phone: user.phone || "",
          role: user.role || "member",
          status: user.status || "active",
          note: input.trim(),
          lastLoginAt: user.lastLoginAt || nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_USERS });
    } catch (err) {
      console.error("Edit user note error:", err);
      alert("บันทึกหมายเหตุไม่สำเร็จ");
    }
  };

  const handleDeleteUserRecord = async (user: MergedAdminUser) => {
    if (!window.confirm(`ลบประวัติผู้ใช้งาน "${user.displayName}" ออกจากรายการ? (ประกาศเดิมจะไม่ถูกลบ)`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, "lost_found_users", user.uid));
      queryClient.invalidateQueries({ queryKey: QUERY_KEY_ADMIN_USERS });
    } catch (err) {
      console.error("Delete user record error:", err);
      alert("ลบข้อมูลผู้ใช้ไม่สำเร็จ");
    }
  };

  const handleViewUserPosts = (user: MergedAdminUser) => {
    setActiveTab("posts");
    setStatusFilter("all");
    setSpeciesFilter("all");
    setProvinceFilter("all");
    setSearchTerm(user.uid);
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
        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-fit mt-2">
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
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "users"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Users size={14} /> จัดการผู้ใช้งาน ({mergedUsers.length})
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
            title="ตามหาเจ้าของ (Found)"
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
                  <option value="found">ตามหาเจ้าของ</option>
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
                                    <PawPrint size={11} /> ตามหาเจ้าของ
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

        {/* TAB 2: Users Management */}
        {activeTab === "users" && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อผู้ใช้, อีเมล, เบอร์โทร, UID หรือหมายเหตุ..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-mint-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: `ทั้งหมด (${mergedUsers.length})` },
                  {
                    id: "active",
                    label: `ปกติ (${mergedUsers.filter((u) => u.status !== "suspended").length})`,
                  },
                  {
                    id: "suspended",
                    label: `ถูกระงับ (${mergedUsers.filter((u) => u.status === "suspended").length})`,
                  },
                  {
                    id: "verified_volunteer",
                    label: `อาสาสมัครยืนยัน (${mergedUsers.filter((u) => u.role === "verified_volunteer").length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserStatusFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      userStatusFilter === f.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Users List */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              {loadingUsers && mergedUsers.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">กำลังโหลดรายชื่อผู้ใช้...</div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  ไม่พบข้อมูลผู้ใช้งานที่ตรงกับเงื่อนไข
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isSuspended = u.status === "suspended";
                    const isVolunteer = u.role === "verified_volunteer";
                    return (
                      <div
                        key={u.uid}
                        className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                          isSuspended ? "bg-rose-50/40" : ""
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center shrink-0">
                              {(u.displayName || "U").slice(0, 1).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {u.displayName}
                              </p>
                              {isVolunteer && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-mint-50 text-mint-700 border border-mint-200">
                                  <ShieldCheck size={11} /> อาสาสมัครยืนยันตัวตน
                                </span>
                              )}
                              {isSuspended ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                                  <Ban size={11} /> ถูกระงับการใช้งาน
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                  ปกติ
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              {u.email && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail size={12} className="text-slate-400" /> {u.email}
                                </span>
                              )}
                              {u.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone size={12} className="text-slate-400" /> {u.phone}
                                </span>
                              )}
                              <span>
                                ประกาศ: <strong className="text-slate-700">{u.postCount}</strong>{" "}
                                {u.reunitedCount > 0 && (
                                  <span className="text-mint-700">(กลับบ้าน {u.reunitedCount})</span>
                                )}
                              </span>
                              {u.heroPoints > 0 && (
                                <span className="text-amber-700 font-semibold">
                                  Hero {u.heroPoints} แต้ม
                                </span>
                              )}
                              {u.lastLoginAt && (
                                <span>เข้าใช้งานล่าสุด: {formatThaiDate(u.lastLoginAt)}</span>
                              )}
                            </div>

                            <p className="text-[11px] text-slate-400 font-mono">UID: {u.uid}</p>

                            {isSuspended && u.banReason && (
                              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200/70 rounded-lg px-2.5 py-1 inline-block">
                                เหตุผลที่ระงับ: {u.banReason}
                              </p>
                            )}
                            {u.note && (
                              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1 inline-block">
                                หมายเหตุ: {u.note}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {u.postCount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleViewUserPosts(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            >
                              <Eye size={13} /> ดูประกาศ ({u.postCount})
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleVerifyVolunteer(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                              isVolunteer
                                ? "border-mint-200 bg-mint-50 text-mint-700 hover:bg-mint-100"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <UserCheck size={13} />
                            {isVolunteer ? "ถอดอาสาฯ" : "ตั้งอาสาสมัคร"}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditUserNote(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            title="บันทึกหมายเหตุแอดมิน"
                          >
                            <FileText size={13} /> หมายเหตุ
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSuspendUser(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                              isSuspended
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            }`}
                          >
                            <Ban size={13} />
                            {isSuspended ? "ปลดระงับ" : "ระงับบัญชี"}
                          </button>

                          {u.isSavedDoc && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUserRecord(u)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-xs font-semibold text-slate-500"
                              title="ลบประวัติผู้ใช้"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Pet Heroes Moderation */}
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
                <PawPrint size={13} /> ตามหาเจ้าของ
              </button>
            </div>

            {/* Smart Paste Bar */}
            <div className="rounded-2xl border border-mint-200/80 bg-mint-50/50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSmartPasteOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-mint-800 text-left"
                >
                  <Sparkles size={14} className="text-mint-600 shrink-0" />
                  <span>วางข้อความจาก Facebook / LINE กรอกให้อัตโนมัติ</span>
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
                    placeholder="วางข้อความจากโพสต์ Facebook / LINE ที่นี่..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                  <div className="flex justify-end">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">เพศ</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="ไม่ทราบ">ไม่ทราบ</option>
                  <option value="ผู้">ผู้</option>
                  <option value="เมีย">เมีย</option>
                </select>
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

            {/* Map Pin Picker (with Auto-Geocode fallback) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      showMapPicker
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    <MapIcon size={13} />
                    {showMapPicker ? "ซ่อนแผนที่" : "จิ้มปักหมุดบนแผนที่"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!navigator.geolocation) return;
                      navigator.geolocation.getCurrentPosition((pos) => {
                        setLat(Number(pos.coords.latitude.toFixed(6)));
                        setLng(Number(pos.coords.longitude.toFixed(6)));
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-mint-50 text-mint-700 border border-mint-200"
                  >
                    <Navigation size={13} /> พิกัด GPS
                  </button>
                  {lat !== null && lng !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setLat(null);
                        setLng(null);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 px-1"
                    >
                      ล้างหมุด
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">
                  {lat !== null && lng !== null
                    ? `พิกัด: ${lat.toFixed(4)}, ${lng.toFixed(4)}`
                    : "ถ้าไม่จิ้ม ระบบแปลงพิกัดจากสถานที่+จังหวัดให้อัตโนมัติ"}
                </span>
              </div>
              {showMapPicker && (
                <div className="space-y-2 pt-1">
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={mapSearchQuery}
                        onChange={(e) => setMapSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSearchMapPlace();
                          }
                        }}
                        placeholder="พิมพ์ชื่อสถานที่เพื่อค้นหาหมุด เช่น BTS กรุงธนบุรี, ตลาดต้นสน..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-mint-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSearchMapPlace}
                      disabled={searchingMap}
                      className="px-3 py-1.5 rounded-lg bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold shrink-0 disabled:opacity-50"
                    >
                      {searchingMap ? "กำลังหา..." : "ค้นหาหมุด"}
                    </button>
                  </div>

                  {mapSearchResults.length > 1 && (
                    <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-28 overflow-y-auto">
                      {mapSearchResults.map((r, idx) => (
                        <button
                          key={`${r.lat}-${r.lng}-${idx}`}
                          type="button"
                          onClick={() => {
                            setLat(r.lat);
                            setLng(r.lng);
                            setMapSearchResults([]);
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-[11px] text-slate-700 hover:bg-mint-50 truncate block"
                        >
                          {r.displayName}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <LostFoundMap
                      mode="picker"
                      lat={lat}
                      lng={lng}
                      onPick={(pickedLat, pickedLng) => {
                        setLat(Number(pickedLat.toFixed(6)));
                        setLng(Number(pickedLng.toFixed(6)));
                      }}
                      heightClass="h-52"
                    />
                  </div>
                </div>
              )}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทร (เว้นว่างได้หากใส่ลิงก์โพสต์ต้นทาง)
                </label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="09x-xxx-xxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ลิงก์โพสต์ต้นทาง Facebook (ใช้แทนเบอร์โทรเพื่อเซฟ PDPA)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.facebook.com/groups/.../posts/..."
                className="w-full px-3 py-2 text-xs border border-blue-200 rounded-xl bg-blue-50/40 focus:bg-white"
              />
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  รูปภาพน้อง (ใส่ได้สูงสุด 3 รูป • รูปหลักแสดงบนการ์ด &amp; โปสเตอร์)
                </label>
                <span className="text-[11px] font-semibold text-slate-400">
                  {photos.length}/3 รูป
                </span>
              </div>

              {photos.length > 0 ? (
                <div className="space-y-2">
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
                        <Upload size={16} className="text-mint-600" />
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
                    * แตะที่รูปเพื่อตั้งเป็น <strong>รูปหลัก</strong> (รูปที่เหลือจะแสดงในหน้าประกาศให้ดูหลายมุม)
                  </p>
                </div>
              ) : (
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                  <Upload size={14} /> เลือกรูปภาพ (สูงสุด 3 รูป)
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
