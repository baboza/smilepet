"use client";

import React, { use, useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, getDoc, collection, query, where, getDocs, deleteDoc, addDoc, updateDoc } from "firebase/firestore";
import {
  ArrowLeft,
  Edit,
  Phone,
  MapPin,
  CalendarPlus,
  Scissors,
  Home,
  Stethoscope,
  FileText,
  Syringe,
  BugOff,
  Printer,
  Image as ImageIcon,
  Trash2,
  ShoppingCart,
  Plus,
  X,
  User,
  Search,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { QUERY_KEYS } from "@/lib/queries";
import { syncPetGsAutoCourse } from "@/lib/gsAutoSync";

const calculateAge = (birthDateStr: string) => {
  if (!birthDateStr || birthDateStr === "-") return "-";

  let birthDate;
  if (birthDateStr.includes("/")) {
    const [d, m, y] = birthDateStr.split("/");
    if (d && m && y) {
      birthDate = new Date(`${y}-${m}-${d}`);
      if (isNaN(birthDate.getTime())) birthDate = new Date(birthDateStr);
    } else {
      birthDate = new Date(birthDateStr);
    }
  } else {
    birthDate = new Date(birthDateStr);
  }

  if (isNaN(birthDate.getTime())) return birthDateStr;

  const today = new Date();
  let years = today.getFullYear() - birthDate.getFullYear();
  let months = today.getMonth() - birthDate.getMonth();

  if (months < 0 || (months === 0 && today.getDate() < birthDate.getDate())) {
    years--;
    months += 12;
  }

  if (years === 0 && months === 0) return "ไม่ถึง 1 เดือน";
  if (years === 0) return `${months} เดือน`;
  if (months === 0) return `${years} ปี`;
  return `${years} ปี ${months} เดือน`;
};

const fetchOwnerProfile = async (id: string) => {
  const ownerDoc = await getDoc(doc(db, "owners", id));
  if (!ownerDoc.exists()) return null;

  const ownerData = ownerDoc.data();
  const petsSnap = await getDocs(query(collection(db, "pets"), where("ownerId", "==", id)));

  const pets = await Promise.all(
    petsSnap.docs.map(async (docSnap) => {
      const petId = docSnap.id;
      const data = docSnap.data();
      const history: any[] = [];

      const [opdSnap, aptSnap, groomSnap, hotelSnap, receiptSnap, vacSnap, parasiteSnap, labSnap, gsSnap] =
        await Promise.all([
          getDocs(query(collection(db, "opd_records"), where("petId", "==", petId))),
          getDocs(query(collection(db, "appointments"), where("petId", "==", petId))),
          getDocs(query(collection(db, "grooming_queues"), where("petId", "==", petId))),
          getDocs(query(collection(db, "hotel_bookings"), where("petId", "==", petId))),
          getDocs(query(collection(db, "linked_receipts"), where("petId", "==", petId))),
          getDocs(query(collection(db, "vaccinations"), where("petId", "==", petId))),
          getDocs(query(collection(db, "parasite_preventions"), where("petId", "==", petId))),
          getDocs(query(collection(db, "lab_records"), where("petId", "==", petId))),
          getDocs(query(collection(db, "gs_records"), where("petId", "==", petId))),
        ]);

      const receiptsByNumber = new Map<string, { id: string; data: any }>();
      receiptSnap.docs.forEach((d) => {
        const receipt = d.data();
        const key = String(receipt.receipt_number || d.id);
        receiptsByNumber.set(key, { id: d.id, data: receipt });
      });
      const usedReceiptDocIds = new Set<string>();

      opdSnap.docs.forEach((d) => {
        const opd = d.data();
        let opdDate = opd.date;
        if (opd.createdAt) {
          const dt = new Date(opd.createdAt);
          opdDate = `${dt.toLocaleDateString("th-TH")} ${dt.toLocaleTimeString("th-TH", {
            hour: "2-digit",
            minute: "2-digit",
          })}`;
        }
        const matchedReceipt = opd.receiptNumber
          ? receiptsByNumber.get(String(opd.receiptNumber))
          : undefined;
        if (matchedReceipt) usedReceiptDocIds.add(matchedReceipt.id);

        history.push({
          id: d.id,
          category: "OPD",
          date: opdDate,
          title: opd.treatmentType || "ประวัติการรักษา (OPD)",
          details: matchedReceipt ? { ...opd, linkedBill: matchedReceipt.data } : opd,
        });
      });

      aptSnap.docs.forEach((d) => {
        const apt = d.data();
        history.push({
          id: d.id,
          category: "นัดหมาย",
          date: apt.date,
          title: apt.type || "นัดหมายติดตามอาการ",
          details: apt,
        });
      });

      groomSnap.docs.forEach((d) => {
        const groom = d.data();
        const matchedReceipt = groom.receiptNumber
          ? receiptsByNumber.get(String(groom.receiptNumber))
          : undefined;
        if (matchedReceipt) usedReceiptDocIds.add(matchedReceipt.id);

        const serviceList = groom.services
          ? Object.entries(groom.services)
              .filter(([, v]) => v === true)
              .map(([k]) => k)
          : [];
        const groomTitle =
          groom.serviceType ||
          (serviceList.length > 0 ? `อาบน้ำตัดขน (${serviceList.join(", ")})` : "คิวอาบน้ำตัดขน");

        history.push({
          id: d.id,
          category: "อาบน้ำตัดขน",
          date: groom.bookingDate,
          title: matchedReceipt
            ? `${groomTitle} • บิล #${matchedReceipt.data.receipt_number}`
            : groomTitle,
          details: matchedReceipt ? { ...groom, linkedBill: matchedReceipt.data } : groom,
        });
      });

      hotelSnap.docs.forEach((d) => {
        const hotel = d.data();
        const matchedReceipt = hotel.receiptNumber
          ? receiptsByNumber.get(String(hotel.receiptNumber))
          : undefined;
        if (matchedReceipt) usedReceiptDocIds.add(matchedReceipt.id);

        history.push({
          id: d.id,
          category: "ฝากเลี้ยง",
          date: hotel.checkIn,
          title: matchedReceipt
            ? `เข้าพักห้อง ${hotel.roomNumber || ""} • บิล #${matchedReceipt.data.receipt_number}`
            : `เข้าพักห้อง ${hotel.roomNumber || ""}`,
          details: matchedReceipt ? { ...hotel, linkedBill: matchedReceipt.data } : hotel,
        });
      });

      vacSnap.docs.forEach((d) => {
        const vac = d.data();
        const matchedReceipt = vac.receiptNumber
          ? receiptsByNumber.get(String(vac.receiptNumber))
          : undefined;
        if (matchedReceipt) usedReceiptDocIds.add(matchedReceipt.id);

        history.push({
          id: d.id,
          category: "วัคซีน",
          date: vac.date,
          title: matchedReceipt
            ? `${vac.vaccineName || "ฉีดวัคซีน"} • บิล #${matchedReceipt.data.receipt_number}`
            : vac.vaccineName || "ฉีดวัคซีน",
          details: matchedReceipt ? { ...vac, linkedBill: matchedReceipt.data } : vac,
        });
      });

      parasiteSnap.docs.forEach((d) => {
        const para = d.data();
        let paraDate = para.date;
        if (para.createdAt) {
          const dt = new Date(para.createdAt);
          paraDate = `${dt.toLocaleDateString("th-TH")} ${dt.toLocaleTimeString("th-TH", {
            hour: "2-digit",
            minute: "2-digit",
          })}`;
        }
        const matchedReceipt = para.receiptNumber
          ? receiptsByNumber.get(String(para.receiptNumber))
          : undefined;
        if (matchedReceipt) usedReceiptDocIds.add(matchedReceipt.id);

        history.push({
          id: d.id,
          category: "กำจัดปรสิต",
          date: paraDate,
          title: matchedReceipt
            ? `${para.preventionName || "กำจัดปรสิต/เห็บหมัด"} • บิล #${matchedReceipt.data.receipt_number}`
            : para.preventionName || "กำจัดปรสิต/เห็บหมัด",
          details: matchedReceipt ? { ...para, linkedBill: matchedReceipt.data } : para,
        });
      });

      receiptSnap.docs.forEach((d) => {
        if (usedReceiptDocIds.has(d.id)) return;
        const receipt = d.data();
        if (
          receipt.opdRecordId ||
          receipt.groomingQueueId ||
          receipt.hotelBookingId ||
          receipt.vaccineRecordId ||
          receipt.parasiteRecordId
        ) {
          const hasOpd = receipt.opdRecordId && opdSnap.docs.some((o) => o.id === receipt.opdRecordId);
          const hasGroom =
            receipt.groomingQueueId &&
            groomSnap.docs.some((g) => g.id === receipt.groomingQueueId);
          const hasHotel =
            receipt.hotelBookingId &&
            hotelSnap.docs.some((h) => h.id === receipt.hotelBookingId);
          const hasVac =
            receipt.vaccineRecordId &&
            vacSnap.docs.some((v) => v.id === receipt.vaccineRecordId);
          const hasPara =
            receipt.parasiteRecordId &&
            parasiteSnap.docs.some((p) => p.id === receipt.parasiteRecordId);
          if (hasOpd || hasGroom || hasHotel || hasVac || hasPara) return;
        }
        const rDate = receipt.receipt_date || receipt.linkedAt;
        let dateStr = "";
        if (rDate) {
          const dateObj = new Date(rDate);
          dateStr = `${dateObj.toLocaleDateString("th-TH")} ${dateObj.toLocaleTimeString("th-TH", {
            hour: "2-digit",
            minute: "2-digit",
          })}`;
        }
        history.push({
          id: d.id,
          category: "ชำระเงิน",
          date: dateStr,
          title: `บิล #${receipt.receipt_number}`,
          details: receipt,
        });
      });

      labSnap.docs.forEach((d) => {
        const lab = d.data();
        let labDate = lab.createdAt;
        if (lab.createdAt) {
          const dt = new Date(lab.createdAt);
          labDate = `${dt.toLocaleDateString("th-TH")} ${dt.toLocaleTimeString("th-TH", {
            hour: "2-digit",
            minute: "2-digit",
          })}`;
        }
        history.push({
          id: d.id,
          category: "ผลแล็บ",
          date: labDate,
          title: lab.title || "ผลแล็บ / X-Ray",
          details: lab,
        });
      });

      const rawGsDocs = gsSnap.docs.map((d) => ({ id: d.id, data: d.data() }));
      const syncedGsDocs = await syncPetGsAutoCourse(petId, data, rawGsDocs);

      syncedGsDocs.forEach((entry) => {
        const gs = entry.data;
        history.push({
          id: entry.id,
          category: "GS",
          date: gs.date || "-",
          title: `ฉีดยา GS เข็มที่ ${gs.dayNumber || 1} / ${data.gsAutoCourse?.totalDays || 84}`,
          details: gs,
        });
      });

      history.sort((a, b) => {
        const timeA = a.details?.createdAt
          ? new Date(a.details.createdAt).getTime()
          : new Date(a.date || 0).getTime();
        const timeB = b.details?.createdAt
          ? new Date(b.details.createdAt).getTime()
          : new Date(b.date || 0).getTime();
        return (timeB || 0) - (timeA || 0);
      });

      let latestWeight = data.weight || "-";
      let latestWeightDate = "";
      const latestOpdWithWeight = history.find(
        (h) => h.category === "OPD" && h.details?.physicalExam?.weight
      );
      if (latestOpdWithWeight) {
        latestWeight = latestOpdWithWeight.details.physicalExam.weight;
        latestWeightDate = latestOpdWithWeight.date;
      }

      return {
        id: petId,
        name: data.name,
        species: data.species,
        breed: data.breed || "-",
        birthDate: data.birthDate || "-",
        color: data.color || "-",
        sex: data.sex || "-",
        sterilization: data.sterilization || "-",
        status: data.status || "มีชีวิต",
        weight: latestWeight,
        weightDate: latestWeightDate,
        photoUrl: data.imageUrl || data.photoUrl || "",
        gsAutoCourse: data.gsAutoCourse || null,
        history,
      };
    })
  );

  return {
    id: ownerDoc.id,
    name: ownerData.name || "ไม่มีชื่อ",
    phone: ownerData.phone || "",
    lineId: ownerData.lineId || "",
    address: ownerData.address || "",
    photoUrl: ownerData.photoUrl || "",
    pets,
  };
};

const getTodayLocalDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split("T")[0];
};

const toStringArray = (val: unknown): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === "string") return val.trim() ? [val.trim()] : [];
  return [];
};

const CATEGORY_COLORS: Record<string, { dot: string; badge: string; card: string }> = {
  OPD: { dot: "bg-blue-500", badge: "bg-blue-100 text-blue-700", card: "bg-blue-50/40 border-blue-100" },
  วัคซีน: { dot: "bg-amber-500", badge: "bg-amber-100 text-amber-700", card: "bg-amber-50/40 border-amber-100" },
  กำจัดปรสิต: { dot: "bg-teal-500", badge: "bg-teal-100 text-teal-700", card: "bg-teal-50/40 border-teal-100" },
  นัดหมาย: { dot: "bg-mint-500", badge: "bg-mint-100 text-mint-700", card: "bg-mint-50/40 border-mint-100" },
  ชำระเงิน: { dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700", card: "bg-emerald-50/40 border-emerald-100" },
  อาบน้ำตัดขน: { dot: "bg-purple-500", badge: "bg-purple-100 text-purple-700", card: "bg-purple-50/40 border-purple-100" },
  ผลแล็บ: { dot: "bg-indigo-500", badge: "bg-indigo-100 text-indigo-700", card: "bg-indigo-50/40 border-indigo-100" },
  ฝากเลี้ยง: { dot: "bg-orange-500", badge: "bg-orange-100 text-orange-700", card: "bg-orange-50/40 border-orange-100" },
  GS: { dot: "bg-violet-500", badge: "bg-violet-100 text-violet-700", card: "bg-violet-50/40 border-violet-100" },
};

export default function OwnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const id = useMemo(() => {
    try {
      return decodeURIComponent(unwrappedParams.id);
    } catch {
      return unwrappedParams.id;
    }
  }, [unwrappedParams.id]);
  const queryClient = useQueryClient();

  const { data: profile, isLoading, refetch } = useQuery({
    queryKey: ["ownerProfile", id],
    queryFn: () => fetchOwnerProfile(id),
  });

  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [petSearch, setPetSearch] = useState("");
  const [petStatusFilter, setPetStatusFilter] = useState<"ทั้งหมด" | "ยังมีชีวิต" | "เสียชีวิตแล้ว">("ทั้งหมด");
  const [categoryFilter, setCategoryFilter] = useState("ทั้งหมด");
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  // GS Daily Injection Modal State
  const [gsModalOpen, setGsModalOpen] = useState(false);
  const [gsDate, setGsDate] = useState(getTodayLocalDate());
  const [gsDayNumber, setGsDayNumber] = useState("1");
  const [gsWeight, setGsWeight] = useState("");
  const [gsDoseMl, setGsDoseMl] = useState("");
  const [gsSite, setGsSite] = useState("สะบักซ้าย");
  const [gsNotes, setGsNotes] = useState("");
  const [gsAutoDaily, setGsAutoDaily] = useState(true);
  const [gsTotalDays, setGsTotalDays] = useState("84");
  const [isSavingGs, setIsSavingGs] = useState(false);

  useEffect(() => {
    if (profile?.pets?.length && !selectedPetId) {
      setSelectedPetId(profile.pets[0].id);
    }
  }, [profile, selectedPetId]);

  const filteredPets = useMemo(() => {
    const pets = profile?.pets || [];
    const q = petSearch.trim().toLowerCase();
    return pets.filter((p) => {
      if (petStatusFilter === "ยังมีชีวิต" && p.status === "เสียชีวิตแล้ว") return false;
      if (petStatusFilter === "เสียชีวิตแล้ว" && p.status !== "เสียชีวิตแล้ว") return false;
      if (!q) return true;
      return (
        (p.name || "").toLowerCase().includes(q) ||
        (p.species || "").toLowerCase().includes(q) ||
        (p.breed || "").toLowerCase().includes(q)
      );
    });
  }, [profile, petSearch, petStatusFilter]);

  const activePet = useMemo(() => {
    if (!profile?.pets?.length) return null;
    return profile.pets.find((p) => p.id === selectedPetId) || profile.pets[0];
  }, [profile, selectedPetId]);

  const activePetGsCount = useMemo(() => {
    if (!activePet) return 0;
    return activePet.history.filter((h: any) => h.category === "GS").length;
  }, [activePet]);

  const openGsModal = () => {
    if (!activePet) return;
    const gsHistory = activePet.history.filter((h: any) => h.category === "GS");
    const lastGs = gsHistory[0]?.details;
    const nextDay = gsHistory.length + 1;
    // Suggest rotating injection site automatically
    const sites = ["สะบักซ้าย", "สะบักขวา", "สีข้างซ้าย", "สีข้างขวา"];
    const lastIdx = lastGs?.site ? sites.indexOf(lastGs.site) : -1;
    const nextSite = sites[(lastIdx + 1) % sites.length];

    setGsDate(getTodayLocalDate());
    setGsDayNumber(String(nextDay));
    setGsWeight(lastGs?.weight || (activePet.weight !== "-" ? String(activePet.weight) : ""));
    setGsDoseMl(lastGs?.doseMl || "");
    setGsSite(nextSite);
    setGsNotes("");
    setGsAutoDaily(activePet.gsAutoCourse?.active ?? true);
    setGsTotalDays(String(activePet.gsAutoCourse?.totalDays || 84));
    setGsModalOpen(true);
  };

  const handleGsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePet) return;
    setIsSavingGs(true);
    try {
      const startDateStr = gsDate || getTodayLocalDate();
      const existingSameDayGs = (activePet.history || []).find(
        (h: any) => h.category === "GS" && h.date === startDateStr && h.id
      );

      if (existingSameDayGs) {
        await updateDoc(doc(db, "gs_records", existingSameDayGs.id), {
          dayNumber: Number(gsDayNumber) || existingSameDayGs.dayNumber || 1,
          weight: gsWeight.trim(),
          doseMl: gsDoseMl.trim(),
          site: gsSite,
          notes: gsNotes.trim(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        await addDoc(collection(db, "gs_records"), {
          petId: activePet.id,
          date: startDateStr,
          dayNumber: Number(gsDayNumber) || 1,
          weight: gsWeight.trim(),
          doseMl: gsDoseMl.trim(),
          site: gsSite,
          notes: gsNotes.trim(),
          createdAt: new Date().toISOString(),
        });
      }

      if (gsAutoDaily) {
        await updateDoc(doc(db, "pets", activePet.id), {
          gsAutoCourse: {
            active: true,
            startDate: activePet.gsAutoCourse?.startDate || startDateStr,
            totalDays: Number(gsTotalDays) || 84,
            defaultDoseMl: gsDoseMl.trim(),
            defaultWeight: gsWeight.trim(),
          },
        });
      }

      setGsModalOpen(false);
      await refetch();
    } catch (error) {
      console.error("Error saving GS record:", error);
      alert("เกิดข้อผิดพลาดในการบันทึกการฉีด GS");
    } finally {
      setIsSavingGs(false);
    }
  };

  const handleStopGsAutoCourse = async () => {
    if (!activePet) return;
    if (!window.confirm("ต้องการหยุดการบันทึกฉีดยา GS อัตโนมัติรายวันใช่หรือไม่?")) return;
    try {
      await updateDoc(doc(db, "pets", activePet.id), {
        "gsAutoCourse.active": false,
      });
      await refetch();
    } catch (error) {
      console.error("Error stopping GS auto course:", error);
      alert("เกิดข้อผิดพลาด");
    }
  };

  const handleDeleteGs = async (gsId: string) => {
    if (!window.confirm("ต้องการลบรายการฉีดยา GS นี้ใช่หรือไม่?")) return;
    try {
      await deleteDoc(doc(db, "gs_records", gsId));
      await refetch();
    } catch (error) {
      console.error("Error deleting GS record:", error);
      alert("เกิดข้อผิดพลาดในการลบ");
    }
  };

  const filteredHistory = useMemo(() => {
    if (!activePet) return [];
    if (categoryFilter === "ทั้งหมด") return activePet.history;
    if (categoryFilter === "OPD") {
      return activePet.history.filter(
        (h: any) => h.category === "OPD" || h.category === "ชำระเงิน"
      );
    }
    return activePet.history.filter((h: any) => h.category === categoryFilter);
  }, [activePet, categoryFilter]);

  const handleDeletePet = async (petId: string, petName: string) => {
    if (
      window.confirm(
        `คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลของ "${petName}"?\n*หากลบแล้วจะไม่สามารถกู้คืนได้`
      )
    ) {
      try {
        await deleteDoc(doc(db, "pets", petId));
        setSelectedPetId(null);
        await refetch();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.coreDirectory });
      } catch (error) {
        console.error("Error deleting pet:", error);
        alert("เกิดข้อผิดพลาดในการลบข้อมูล");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 space-y-4">
        <div className="h-16 bg-white rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 h-96 bg-white rounded-2xl animate-pulse" />
          <div className="lg:col-span-8 h-96 bg-white rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <User size={40} className="text-slate-300 mb-3" />
        <h2 className="text-base font-bold text-slate-800">ไม่พบข้อมูลลูกค้า</h2>
        <Link
          href="/patients"
          className="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
        >
          กลับไปหน้าทะเบียนลูกค้า
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title={`แฟ้มประวัติ — ${profile.name}`}
        subtitle={`สัตว์เลี้ยงในดูแล ${profile.pets.length} ตัว ${
          profile.phone ? `• โทร ${profile.phone}` : ""
        }`}
        actions={
          <>
            <Link
              href="/patients"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <ArrowLeft size={16} />
              <span>กลับทะเบียน</span>
            </Link>
            <Link
              href={`/patients/${id}/edit`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <Edit size={15} />
              <span>แก้ไขเจ้าของ</span>
            </Link>
            <Link
              href="/patients/register"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus size={16} />
              <span>เพิ่มสัตว์เลี้ยง</span>
            </Link>
          </>
        }
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 4 COLS: Owner Card + Pets List */}
          <div className="lg:col-span-4 space-y-5">
            {/* Owner Details Card */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {profile.photoUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({ url: profile.photoUrl, name: profile.name })
                      }
                      title="คลิกเพื่อดูรูปขนาดใหญ่"
                      className="shrink-0 rounded-full overflow-hidden border border-slate-200 focus:outline-none focus:ring-2 focus:ring-mint-500"
                    >
                      <img
                        src={profile.photoUrl}
                        alt={profile.name}
                        className="w-12 h-12 object-cover"
                      />
                    </button>
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-mint-50 text-mint-700 border border-mint-100 flex items-center justify-center font-bold text-base shrink-0">
                      {profile.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 truncate">{profile.name}</h2>
                    <p className="text-xs text-slate-400">
                      {profile.lineId ? `LINE: ${profile.lineId}` : "ข้อมูลเจ้าของสัตว์"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                {profile.phone && (
                  <a
                    href={`tel:${profile.phone}`}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-mint-50 text-mint-700 font-semibold border border-mint-200/80 hover:bg-mint-600 hover:text-white transition-colors w-full justify-center tabular-nums"
                  >
                    <Phone size={14} /> โทร {profile.phone}
                  </a>
                )}
                {profile.address && (
                  <p className="text-slate-600 flex items-start gap-2 pt-1">
                    <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                    <span>{profile.address}</span>
                  </p>
                )}
              </div>
            </section>

            {/* Compact Searchable Pets Selector */}
            <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="p-4 border-b border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    สัตว์เลี้ยงในดูแล ({profile.pets.length} ตัว)
                  </h3>
                  {profile.pets.length > 3 && (
                    <span className="text-[11px] text-slate-400">
                      แสดง {filteredPets.length} ตัว
                    </span>
                  )}
                </div>

                {profile.pets.length > 3 && (
                  <>
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={petSearch}
                        onChange={(e) => setPetSearch(e.target.value)}
                        placeholder="ค้นหาชื่อสัตว์, ชนิด, พันธุ์..."
                        className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500"
                      />
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      {(["ทั้งหมด", "ยังมีชีวิต", "เสียชีวิตแล้ว"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setPetStatusFilter(st)}
                          className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            petStatusFilter === st
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {filteredPets.length > 0 ? (
                <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                  {filteredPets.map((pet) => {
                    const isSelected = activePet?.id === pet.id;
                    const isDeceased = pet.status === "เสียชีวิตแล้ว";
                    return (
                      <div
                        key={pet.id}
                        onClick={() => {
                          setSelectedPetId(pet.id);
                          setCategoryFilter("ทั้งหมด");
                        }}
                        className={`px-4 py-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-mint-50/90 border-l-4 border-l-mint-600"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {pet.photoUrl ? (
                            <img
                              src={pet.photoUrl}
                              alt={pet.name}
                              className={`w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 ${
                                isDeceased ? "grayscale" : ""
                              }`}
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-xl shrink-0">
                              {pet.species === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4
                                className={`text-sm font-bold truncate ${
                                  isSelected ? "text-mint-800" : "text-slate-900"
                                }`}
                              >
                                {pet.name}
                              </h4>
                              {isDeceased && (
                                <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-600 rounded">
                                  เสียชีวิตแล้ว
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              {pet.species} • {pet.breed} • {calculateAge(pet.birthDate)}
                            </p>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            href={`/patients/pet/${pet.id}/edit`}
                            title="แก้ไขข้อมูลสัตว์เลี้ยง"
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Edit size={14} />
                          </Link>
                          <button
                            onClick={() => handleDeletePet(pet.id, pet.name)}
                            title="ลบสัตว์เลี้ยง"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-slate-400">
                  {profile.pets.length === 0
                    ? "ยังไม่มีสัตว์เลี้ยงในทะเบียนของลูกค้าท่านนี้"
                    : "ไม่พบสัตว์เลี้ยงที่ตรงกับคำค้นหา"}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT 8 COLS: Selected Pet Spotlight + Unified Medical & Service Timeline */}
          <div className="lg:col-span-8 space-y-5">
            {/* Selected Pet Spotlight Card (Always at the top — zero scrolling!) */}
            {activePet && (
              <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {activePet.photoUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImage({ url: activePet.photoUrl, name: activePet.name })
                        }
                        title="คลิกเพื่อดูรูปขนาดใหญ่"
                        className="shrink-0 group relative rounded-2xl overflow-hidden border border-slate-200 focus:outline-none focus:ring-2 focus:ring-mint-500"
                      >
                        <img
                          src={activePet.photoUrl}
                          alt={activePet.name}
                          className={`w-24 h-24 sm:w-28 sm:h-28 object-cover transition-transform group-hover:scale-105 ${
                            activePet.status === "เสียชีวิตแล้ว" ? "grayscale" : ""
                          }`}
                        />
                      </button>
                    ) : (
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-100 flex items-center justify-center text-4xl shrink-0">
                        {activePet.species === "แมว" ? "🐱" : "🐶"}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-bold text-slate-900">{activePet.name}</h2>
                        {activePet.status === "เสียชีวิตแล้ว" && (
                          <span className="px-2.5 py-0.5 text-[11px] font-bold bg-slate-200 text-slate-700 rounded-full">
                            เสียชีวิตแล้ว
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {activePet.species} • พันธุ์ {activePet.breed} • สี {activePet.color}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-medium">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          เพศ: {activePet.sex}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          อายุ: {calculateAge(activePet.birthDate)}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          ทำหมัน: {activePet.sterilization}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-mint-50 text-mint-700 font-semibold">
                          น้ำหนัก: {activePet.weight !== "-" ? `${activePet.weight} kg` : "-"}
                        </span>
                        {activePetGsCount > 0 && (
                          <span className="px-2.5 py-1 rounded-lg bg-violet-100 text-violet-800 font-bold tabular-nums">
                            ฉีด GS: {activePetGsCount} / {activePet.gsAutoCourse?.totalDays || 84} เข็ม
                          </span>
                        )}
                        {activePet.gsAutoCourse?.active && (
                          <button
                            type="button"
                            onClick={handleStopGsAutoCourse}
                            title="คลิกเพื่อหยุดบันทึกอัตโนมัติรายวัน"
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
                          >
                            ● บันทึก GS อัตโนมัติทุกวัน (หยุด)
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    <Link
                      href={`/patients/pet/${activePet.id}/edit`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
                    >
                      <Edit size={14} /> แก้ไข
                    </Link>
                    <button
                      onClick={() => handleDeletePet(activePet.id, activePet.name)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={14} /> ลบ
                    </button>
                  </div>
                </div>

                {/* Quick Actions for Selected Pet */}
                <div className="grid grid-cols-3 sm:grid-cols-9 gap-2 pt-3 border-t border-slate-100">
                  <Link
                    href={`/opd/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 text-blue-700 transition-colors"
                  >
                    <Stethoscope size={17} />
                    <span className="text-[11px] font-bold">OPD</span>
                  </Link>
                  <button
                    type="button"
                    onClick={openGsModal}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-violet-50/80 hover:bg-violet-100 text-violet-700 transition-colors"
                  >
                    <Syringe size={17} />
                    <span className="text-[11px] font-bold">ฉีด GS</span>
                  </button>
                  <Link
                    href={`/pos?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-mint-50/70 hover:bg-mint-100/80 text-mint-700 transition-colors"
                  >
                    <ShoppingCart size={17} />
                    <span className="text-[11px] font-bold">คิดเงิน</span>
                  </Link>
                  <Link
                    href={`/vaccine/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-amber-50/70 hover:bg-amber-100/80 text-amber-700 transition-colors"
                  >
                    <Syringe size={17} />
                    <span className="text-[11px] font-bold">วัคซีน</span>
                  </Link>
                  <Link
                    href={`/parasite/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-teal-50/70 hover:bg-teal-100/80 text-teal-700 transition-colors"
                  >
                    <BugOff size={17} />
                    <span className="text-[11px] font-bold">ปรสิต</span>
                  </Link>
                  <Link
                    href={`/appointments/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-700 transition-colors"
                  >
                    <CalendarPlus size={17} />
                    <span className="text-[11px] font-bold">นัดหมาย</span>
                  </Link>
                  <Link
                    href={`/grooming/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-purple-50/70 hover:bg-purple-100/80 text-purple-700 transition-colors"
                  >
                    <Scissors size={17} />
                    <span className="text-[11px] font-bold">อาบน้ำ</span>
                  </Link>
                  <Link
                    href={`/hotel/new?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50/70 hover:bg-orange-100/80 text-orange-700 transition-colors"
                  >
                    <Home size={17} />
                    <span className="text-[11px] font-bold">ฝากเลี้ยง</span>
                  </Link>
                  <Link
                    href={`/patients/${id}/forms?petId=${activePet.id}`}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-rose-50/70 hover:bg-rose-100/80 text-rose-700 transition-colors"
                  >
                    <Printer size={17} />
                    <span className="text-[11px] font-bold">ฟอร์ม</span>
                  </Link>
                </div>
              </section>
            )}

            <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="p-5 border-b border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {activePet?.photoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImage({ url: activePet.photoUrl, name: activePet.name })
                        }
                        title="คลิกเพื่อดูรูปขนาดใหญ่"
                        className="shrink-0 rounded-2xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-mint-500 transition-all"
                      >
                        <img
                          src={activePet.photoUrl}
                          alt={activePet.name}
                          className="w-14 h-14 object-cover"
                        />
                      </button>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                        <FileText size={17} className="text-blue-600 shrink-0" />
                        ประวัติการรักษาและบริการ
                        {activePet && (
                          <span className="text-mint-700">— {activePet.name}</span>
                        )}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        แสดง {filteredHistory.length} จาก {activePet?.history.length || 0} รายการ
                      </p>
                    </div>
                  </div>
                  {activePet && (
                    <Link
                      href={`/opd/new?petId=${activePet.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                    >
                      <Stethoscope size={14} /> บันทึก OPD ใหม่
                    </Link>
                  )}
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                  {[
                    "ทั้งหมด",
                    "GS",
                    "OPD",
                    "วัคซีน",
                    "กำจัดปรสิต",
                    "นัดหมาย",
                    "ชำระเงิน",
                    "อาบน้ำตัดขน",
                    "ฝากเลี้ยง",
                  ].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                        categoryFilter === cat
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5">
                {filteredHistory.length > 0 ? (
                  <div className="space-y-4 relative before:absolute before:inset-y-0 before:left-[11px] before:w-[2px] before:bg-slate-100">
                    {filteredHistory.map((record: any) => {
                      const style = CATEGORY_COLORS[record.category] || {
                        dot: "bg-slate-400",
                        badge: "bg-slate-100 text-slate-700",
                        card: "bg-slate-50 border-slate-100",
                      };

                      return (
                        <div key={`${record.category}-${record.id}`} className="relative pl-8">
                          <div
                            className={`absolute left-0 top-2 w-6 h-6 rounded-full border-4 border-white ${style.dot}`}
                          />
                          <div className={`p-4 rounded-xl border text-xs space-y-2 ${style.card}`}>
                            <div className="flex justify-between items-start gap-2 pb-2 border-b border-slate-200/60">
                              <div>
                                <p className="text-sm font-bold text-slate-900">
                                  {record.category === "ชำระเงิน" ? (
                                    <button
                                      onClick={() => setSelectedReceipt(record.details)}
                                      className="text-emerald-700 hover:underline"
                                    >
                                      {record.title}
                                    </button>
                                  ) : (
                                    record.title
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                  {record.date}
                                </p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${style.badge}`}
                              >
                                {record.category}
                              </span>
                            </div>

                            {/* OPD Details */}
                            {record.category === "OPD" && (
                              <div className="space-y-1 text-slate-700">
                                {record.details.physicalExam?.weight && (
                                  <p>
                                    <strong>น้ำหนัก:</strong> {record.details.physicalExam.weight} kg
                                  </p>
                                )}
                                {(toStringArray(record.details.chiefComplaint?.items).length > 0 ||
                                  record.details.chiefComplaint?.others) && (
                                  <p>
                                    <strong>อาการ:</strong>{" "}
                                    {[
                                      ...toStringArray(record.details.chiefComplaint?.items),
                                      record.details.chiefComplaint?.others,
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                  </p>
                                )}
                                {(toStringArray(record.details.diagnosis).length > 0 ||
                                  record.details.diagnosisOthers) && (
                                  <p>
                                    <strong>วินิจฉัย:</strong>{" "}
                                    {[
                                      ...toStringArray(record.details.diagnosis),
                                      record.details.diagnosisOthers,
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                  </p>
                                )}
                                {record.details.treatment &&
                                  Object.keys(record.details.treatment).some(
                                    (k) => record.details.treatment[k]
                                  ) && (
                                    <p>
                                      <strong>การรักษา:</strong>{" "}
                                      {Object.keys(record.details.treatment)
                                        .filter((k) => record.details.treatment[k])
                                        .join(", ")}
                                    </p>
                                  )}
                                {record.details.notes && (
                                  <p>
                                    <strong>หมายเหตุ:</strong> {record.details.notes}
                                  </p>
                                )}
                                {Array.isArray(record.details.attachments) &&
                                  record.details.attachments.length > 0 && (
                                    <div className="pt-2 mt-2 border-t border-blue-200/60">
                                      <p className="font-bold text-slate-700 mb-1.5">
                                        ไฟล์แนบ ({record.details.attachments.length}):
                                      </p>
                                      <div className="flex flex-wrap gap-2">
                                        {record.details.attachments.map((att: any, idx: number) => (
                                          <a
                                            key={idx}
                                            href={att.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-blue-200 text-blue-700 rounded-lg hover:bg-blue-50 transition-colors font-semibold"
                                          >
                                            <ImageIcon size={13} />
                                            <span>
                                              [{att.category || "ไฟล์"}] {att.title || att.name}
                                            </span>
                                          </a>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                {record.details.linkedBill && (
                                  <div className="pt-2 mt-2 border-t border-blue-200/60 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-emerald-700">
                                        บิลที่เชื่อมไว้ #{record.details.linkedBill.receipt_number}
                                      </span>
                                      <button
                                        onClick={() => setSelectedReceipt(record.details.linkedBill)}
                                        className="text-xs font-semibold text-emerald-700 hover:underline"
                                      >
                                        ดูรายการในบิล (฿
                                        {Number(record.details.linkedBill.total_money || 0).toLocaleString()})
                                      </button>
                                    </div>
                                    {Array.isArray(record.details.linkedBill.line_items) &&
                                      record.details.linkedBill.line_items.length > 0 && (
                                        <div className="bg-white/80 rounded-lg border border-emerald-100 divide-y divide-emerald-50">
                                          {record.details.linkedBill.line_items.map((it: any, idx: number) => (
                                            <div
                                              key={idx}
                                              className="flex items-center justify-between gap-2 px-2.5 py-1 text-xs"
                                            >
                                              <span className="text-slate-700 truncate">
                                                {it.item_name || it.name || "รายการ"}
                                                {(it.quantity || 1) > 1 ? ` x${it.quantity}` : ""}
                                              </span>
                                              <span className="text-slate-600 font-semibold tabular-nums shrink-0">
                                                ฿{Number(it.total_money ?? (it.price || 0) * (it.quantity || 1)).toLocaleString()}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                  </div>
                                )}
                              </div>
                            )}

                            {(record.category === "อาบน้ำตัดขน" ||
                              record.category === "ฝากเลี้ยง" ||
                              record.category === "วัคซีน" ||
                              record.category === "กำจัดปรสิต") &&
                              record.details.linkedBill && (
                              <div className="space-y-1.5">
                                {Array.isArray(record.details.linkedBill.line_items) &&
                                  record.details.linkedBill.line_items.length > 0 && (
                                    <div className="bg-white/80 rounded-lg border border-emerald-100 divide-y divide-emerald-50">
                                      {record.details.linkedBill.line_items.map((it: any, idx: number) => (
                                        <div
                                          key={idx}
                                          className="flex items-center justify-between gap-2 px-2.5 py-1 text-xs"
                                        >
                                          <span className="text-slate-700 truncate">
                                            {it.item_name || it.name || "รายการ"}
                                            {(it.quantity || 1) > 1 ? ` x${it.quantity}` : ""}
                                          </span>
                                          <span className="text-slate-600 font-semibold tabular-nums shrink-0">
                                            ฿{Number(it.total_money ?? (it.price || 0) * (it.quantity || 1)).toLocaleString()}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-emerald-700 tabular-nums text-xs">
                                    ชำระแล้ว ฿{Number(record.details.linkedBill.total_money || 0).toLocaleString()}
                                  </span>
                                  <button
                                    onClick={() => setSelectedReceipt(record.details.linkedBill)}
                                    className="text-xs font-semibold text-emerald-700 hover:underline"
                                  >
                                    ดูรายการในบิล
                                  </button>
                                </div>
                              </div>
                            )}

                            {record.category === "นัดหมาย" && (
                              <div className="space-y-1 text-slate-700">
                                <p>
                                  <strong>เวลา:</strong> {record.details.time || "-"}
                                </p>
                                {record.details.notes && (
                                  <p>
                                    <strong>รายละเอียด:</strong> {record.details.notes}
                                  </p>
                                )}
                              </div>
                            )}

                            {record.category === "วัคซีน" && (
                              <div className="space-y-1 text-slate-700">
                                {record.details.weight && (
                                  <p>
                                    <strong>น้ำหนัก:</strong> {record.details.weight} kg
                                  </p>
                                )}
                                {record.details.lotNumber && (
                                  <p>
                                    <strong>Lot No:</strong> {record.details.lotNumber}
                                  </p>
                                )}
                                {record.details.nextAppointmentDate && (
                                  <p className="text-amber-700 font-semibold">
                                    นัดฉีดครั้งต่อไป: {record.details.nextAppointmentDate}
                                  </p>
                                )}
                              </div>
                            )}

                            {record.category === "กำจัดปรสิต" && (
                              <div className="space-y-1 text-slate-700">
                                {record.details.weight && (
                                  <p>
                                    <strong>น้ำหนัก:</strong> {record.details.weight} kg
                                  </p>
                                )}
                                {record.details.notes && (
                                  <p>
                                    <strong>หมายเหตุ:</strong> {record.details.notes}
                                  </p>
                                )}
                                {record.details.nextAppointmentDate && (
                                  <p className="text-teal-700 font-semibold">
                                    นัดให้ยาครั้งต่อไป: {record.details.nextAppointmentDate}
                                  </p>
                                )}
                              </div>
                            )}

                            {record.category === "ชำระเงิน" && (
                              <div className="space-y-2">
                                {Array.isArray(record.details.line_items) &&
                                  record.details.line_items.length > 0 && (
                                    <div className="bg-white/80 rounded-lg border border-emerald-100 divide-y divide-emerald-50">
                                      {record.details.line_items.map((it: any, idx: number) => {
                                        const itemName = it.item_name || it.name || "รายการ";
                                        const qty = it.quantity || 1;
                                        const itemTotal =
                                          it.total_money ?? (it.price || 0) * qty;
                                        return (
                                          <div
                                            key={idx}
                                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                                          >
                                            <span className="text-slate-700 font-medium truncate">
                                              {itemName}
                                              {qty > 1 && (
                                                <span className="text-slate-400 ml-1">x{qty}</span>
                                              )}
                                            </span>
                                            <span className="text-slate-600 font-semibold tabular-nums shrink-0">
                                              ฿{Number(itemTotal || 0).toLocaleString()}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <span className="font-bold text-emerald-700 tabular-nums text-sm">
                                    รวม ฿{Number(record.details.total_money || 0).toLocaleString()}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {Array.isArray(record.details.line_items) &&
                                      record.details.line_items.some((it: any) =>
                                        /วัคซีน|พิษสุนัขบ้า|รวมแมว|รวมสุนัข|ลิวคีเมีย|fiv|felv|rabies/i.test(
                                          it.item_name || it.name || ""
                                        )
                                      ) && (
                                        <Link
                                          href={`/vaccine/new?petId=${activePet?.id || ""}&receipt=${record.details.receipt_number}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                                        >
                                          ลงประวัติวัคซีน
                                        </Link>
                                      )}
                                    {Array.isArray(record.details.line_items) &&
                                      record.details.line_items.some((it: any) =>
                                        /เห็บ|หมัด|พยาธิ|nexgard|bravecto|revolution|simparica|advocate|broadline|frontline|drontal/i.test(
                                          it.item_name || it.name || ""
                                        )
                                      ) && (
                                        <Link
                                          href={`/parasite/new?petId=${activePet?.id || ""}&receipt=${record.details.receipt_number}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition-colors"
                                        >
                                          ลงประวัติปรสิต
                                        </Link>
                                      )}
                                    <Link
                                      href={`/opd/new?petId=${activePet?.id || ""}&receipt=${record.details.receipt_number}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
                                    >
                                      เติมบันทึก OPD / ผลแล็บ
                                    </Link>
                                    <button
                                      onClick={() => setSelectedReceipt(record.details)}
                                      className="text-xs font-semibold text-emerald-700 hover:underline"
                                    >
                                      ดูรายการในบิล
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {record.category === "ผลแล็บ" && record.details.fileUrl && (
                              <a
                                href={record.details.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-50 font-semibold"
                              >
                                <ImageIcon size={13} /> เปิดดูไฟล์ผลแล็บ
                              </a>
                            )}

                            {record.category === "GS" && (
                              <div className="space-y-1 text-slate-700">
                                <div className="flex flex-wrap gap-2">
                                  {record.details.doseMl && (
                                    <span className="px-2 py-0.5 rounded bg-white border border-violet-200 font-bold text-violet-800">
                                      ปริมาณ: {record.details.doseMl} ml
                                    </span>
                                  )}
                                  {record.details.weight && (
                                    <span className="px-2 py-0.5 rounded bg-white border border-violet-200 font-semibold">
                                      น้ำหนัก: {record.details.weight} kg
                                    </span>
                                  )}
                                  {record.details.site && (
                                    <span className="px-2 py-0.5 rounded bg-white border border-violet-200 font-semibold">
                                      ตำแหน่ง: {record.details.site}
                                    </span>
                                  )}
                                </div>
                                {record.details.notes && (
                                  <p className="pt-1">
                                    <strong>หมายเหตุ:</strong> {record.details.notes}
                                  </p>
                                )}
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteGs(record.id)}
                                    className="text-[11px] font-semibold text-red-500 hover:text-red-700"
                                  >
                                    ลบรายการนี้
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-400">
                    ยังไม่มีประวัติในหมวดหมู่นี้
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* GS Daily Injection Modal */}
      {gsModalOpen && activePet && (
        <div
          onClick={() => setGsModalOpen(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  บันทึกฉีดยา GS รายวัน — {activePet.name}
                </h3>
                <p className="text-xs text-slate-500">
                  บันทึกเข็มที่ฉีด น้ำหนัก ปริมาณยา และตำแหน่งฉีด (ไม่ต้อง Admit)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGsSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันที่ฉีด
                  </label>
                  <input
                    type="date"
                    value={gsDate}
                    onChange={(e) => setGsDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เข็มที่ (จาก 84 วัน)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={gsDayNumber}
                    onChange={(e) => setGsDayNumber(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ปริมาณยา (ml)
                  </label>
                  <input
                    type="text"
                    value={gsDoseMl}
                    onChange={(e) => setGsDoseMl(e.target.value)}
                    placeholder="เช่น 1.2"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    น้ำหนักวันนี้ (kg)
                  </label>
                  <input
                    type="text"
                    value={gsWeight}
                    onChange={(e) => setGsWeight(e.target.value)}
                    placeholder="เช่น 3.4"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ตำแหน่งที่ฉีด (สลับตำแหน่งลดอาการเจ็บ)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {["สะบักซ้าย", "สะบักขวา", "สีข้างซ้าย", "สีข้างขวา"].map((site) => (
                    <button
                      type="button"
                      key={site}
                      onClick={() => setGsSite(site)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        gsSite === site
                          ? "bg-violet-600 text-white border-violet-600"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {site}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หมายเหตุ / อาการวันนี้
                </label>
                <textarea
                  rows={2}
                  value={gsNotes}
                  onChange={(e) => setGsNotes(e.target.value)}
                  placeholder="เช่น กินเก่ง ร่าเริง ไม่ซึม..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200/80 space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gsAutoDaily}
                    onChange={(e) => setGsAutoDaily(e.target.checked)}
                    className="w-4 h-4 accent-violet-600 rounded"
                  />
                  <span className="text-xs font-bold text-violet-900">
                    ให้ระบบบันทึกฉีดยาให้อัตโนมัติทุกวันจนครบคอร์ส
                  </span>
                </label>
                {gsAutoDaily && (
                  <div className="flex items-center gap-2 pl-6">
                    <span className="text-[11px] text-violet-700">จำนวนวันทั้งหมดของคอร์ส:</span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={gsTotalDays}
                      onChange={(e) => setGsTotalDays(e.target.value)}
                      className="w-20 px-2 py-1 text-xs font-bold border border-violet-200 rounded-lg bg-white text-center tabular-nums"
                    />
                    <span className="text-[11px] text-violet-700">วัน (ตั้งแต่ {gsDate})</span>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGsModalOpen(false)}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingGs}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl shadow-sm disabled:opacity-60"
                >
                  {isSavingGs ? "กำลังบันทึก..." : "บันทึกฉีด GS"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pet Photo Lightbox Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 bg-slate-900/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">{previewImage.name}</h3>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center p-2">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[75vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Receipt Detail Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                รายละเอียดบิล #{selectedReceipt.receipt_number}
              </h3>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="divide-y divide-slate-100 text-sm">
                {(selectedReceipt.line_items || []).map((item: any, idx: number) => (
                  <div key={idx} className="py-2 flex justify-between gap-2">
                    <span className="text-slate-700">
                      {item.item_name}{" "}
                      <span className="text-xs text-slate-400">x{item.quantity}</span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      ฿{Number(item.total_money || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-700">ยอดรวมสุทธิ</span>
                <span className="text-lg font-extrabold text-mint-700 tabular-nums">
                  ฿{Number(selectedReceipt.total_money || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
