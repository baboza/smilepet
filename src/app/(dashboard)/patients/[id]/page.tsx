"use client";

import React, { use, useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, getDoc, collection, query, where, getDocs, deleteDoc } from "firebase/firestore";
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
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { QUERY_KEYS } from "@/lib/queries";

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

      const [opdSnap, aptSnap, groomSnap, hotelSnap, receiptSnap, vacSnap, parasiteSnap, labSnap] =
        await Promise.all([
          getDocs(query(collection(db, "opd_records"), where("petId", "==", petId))),
          getDocs(query(collection(db, "appointments"), where("petId", "==", petId))),
          getDocs(query(collection(db, "grooming_queues"), where("petId", "==", petId))),
          getDocs(query(collection(db, "hotel_bookings"), where("petId", "==", petId))),
          getDocs(query(collection(db, "linked_receipts"), where("petId", "==", petId))),
          getDocs(query(collection(db, "vaccinations"), where("petId", "==", petId))),
          getDocs(query(collection(db, "parasite_preventions"), where("petId", "==", petId))),
          getDocs(query(collection(db, "lab_records"), where("petId", "==", petId))),
        ]);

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
        history.push({
          id: d.id,
          category: "OPD",
          date: opdDate,
          title: opd.treatmentType || "ประวัติการรักษา (OPD)",
          details: opd,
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
        history.push({
          id: d.id,
          category: "อาบน้ำตัดขน",
          date: groom.bookingDate,
          title: "คิวอาบน้ำตัดขน",
          details: groom,
        });
      });

      hotelSnap.docs.forEach((d) => {
        const hotel = d.data();
        history.push({
          id: d.id,
          category: "ฝากเลี้ยง",
          date: hotel.checkIn,
          title: `เข้าพักห้อง ${hotel.roomNumber || ""}`,
          details: hotel,
        });
      });

      receiptSnap.docs.forEach((d) => {
        const receipt = d.data();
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

      vacSnap.docs.forEach((d) => {
        const vac = d.data();
        history.push({
          id: d.id,
          category: "วัคซีน",
          date: vac.date,
          title: vac.vaccineName || "ฉีดวัคซีน",
          details: vac,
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
        history.push({
          id: d.id,
          category: "กำจัดปรสิต",
          date: paraDate,
          title: para.preventionName || "กำจัดปรสิต/เห็บหมัด",
          details: para,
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
    pets,
  };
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
};

export default function OwnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();

  const { data: profile, isLoading, refetch } = useQuery({
    queryKey: ["ownerProfile", id],
    queryFn: () => fetchOwnerProfile(id),
  });

  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("ทั้งหมด");
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  useEffect(() => {
    if (profile?.pets?.length && !selectedPetId) {
      setSelectedPetId(profile.pets[0].id);
    }
  }, [profile, selectedPetId]);

  const activePet = useMemo(() => {
    if (!profile?.pets?.length) return null;
    return profile.pets.find((p) => p.id === selectedPetId) || profile.pets[0];
  }, [profile, selectedPetId]);

  const filteredHistory = useMemo(() => {
    if (!activePet) return [];
    if (categoryFilter === "ทั้งหมด") return activePet.history;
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
                  <div className="w-11 h-11 rounded-xl bg-mint-50 text-mint-700 border border-mint-100 flex items-center justify-center font-bold text-base shrink-0">
                    {profile.name.charAt(0)}
                  </div>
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

            {/* Pets List */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
                สัตว์เลี้ยงในดูแล ({profile.pets.length} ตัว)
              </h3>

              {profile.pets.length > 0 ? (
                profile.pets.map((pet) => {
                  const isSelected = activePet?.id === pet.id;
                  return (
                    <div
                      key={pet.id}
                      onClick={() => {
                        setSelectedPetId(pet.id);
                        setCategoryFilter("ทั้งหมด");
                      }}
                      className={`bg-white p-4 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? "border-mint-500 ring-2 ring-mint-500/20 shadow-sm"
                          : "border-slate-200/80 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {pet.photoUrl ? (
                          <img
                            src={pet.photoUrl}
                            alt={pet.name}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-2xl shrink-0">
                            {pet.species === "แมว" ? "🐱" : "🐶"}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-sm font-bold text-slate-900 truncate">
                                  {pet.name}
                                </h4>
                                {pet.status === "เสียชีวิตแล้ว" && (
                                  <span className="shrink-0 px-2 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded-full">
                                    เสียชีวิตแล้ว
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 truncate">
                                {pet.species} • {pet.breed}
                              </p>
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

                          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-600 mt-2">
                            <span>เพศ: {pet.sex}</span>
                            <span>อายุ: {calculateAge(pet.birthDate)}</span>
                            <span>ทำหมัน: {pet.sterilization}</span>
                            <span className="font-semibold text-mint-700">
                              นน: {pet.weight !== "-" ? `${pet.weight} kg` : "-"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Actions for this pet */}
                      <div
                        className="grid grid-cols-4 gap-1.5 mt-3.5 pt-3 border-t border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/opd/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-blue-50 text-blue-600 transition-colors"
                        >
                          <Stethoscope size={16} />
                          <span className="text-[10px] font-bold">OPD</span>
                        </Link>
                        <Link
                          href={`/pos?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-mint-50 text-mint-700 transition-colors"
                        >
                          <ShoppingCart size={16} />
                          <span className="text-[10px] font-bold">คิดเงิน</span>
                        </Link>
                        <Link
                          href={`/vaccine/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-amber-50 text-amber-600 transition-colors"
                        >
                          <Syringe size={16} />
                          <span className="text-[10px] font-bold">วัคซีน</span>
                        </Link>
                        <Link
                          href={`/parasite/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-teal-50 text-teal-600 transition-colors"
                        >
                          <BugOff size={16} />
                          <span className="text-[10px] font-bold">ปรสิต</span>
                        </Link>
                        <Link
                          href={`/appointments/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-emerald-50 text-emerald-600 transition-colors"
                        >
                          <CalendarPlus size={16} />
                          <span className="text-[10px] font-bold">นัดหมาย</span>
                        </Link>
                        <Link
                          href={`/grooming/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-purple-50 text-purple-600 transition-colors"
                        >
                          <Scissors size={16} />
                          <span className="text-[10px] font-bold">อาบน้ำ</span>
                        </Link>
                        <Link
                          href={`/hotel/new?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-orange-50 text-orange-600 transition-colors"
                        >
                          <Home size={16} />
                          <span className="text-[10px] font-bold">ฝากเลี้ยง</span>
                        </Link>
                        <Link
                          href={`/patients/${id}/forms?petId=${pet.id}`}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-rose-50 text-rose-600 transition-colors"
                        >
                          <Printer size={16} />
                          <span className="text-[10px] font-bold">ฟอร์ม</span>
                        </Link>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-400">
                  ยังไม่มีสัตว์เลี้ยงในทะเบียนของลูกค้าท่านนี้
                </div>
              )}
            </section>
          </div>

          {/* RIGHT 8 COLS: Unified Medical & Service Timeline */}
          <div className="lg:col-span-8">
            <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="p-5 border-b border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <FileText size={17} className="text-blue-600" />
                      ประวัติการรักษาและบริการ
                      {activePet && (
                        <span className="text-mint-700">— {activePet.name}</span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      แสดง {filteredHistory.length} จาก {activePet?.history.length || 0} รายการ
                    </p>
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
                                {(record.details.chiefComplaint?.items?.length > 0 ||
                                  record.details.chiefComplaint?.others) && (
                                  <p>
                                    <strong>อาการ:</strong>{" "}
                                    {[
                                      ...(record.details.chiefComplaint?.items || []),
                                      record.details.chiefComplaint?.others,
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                  </p>
                                )}
                                {(record.details.diagnosis?.length > 0 ||
                                  record.details.diagnosisOthers) && (
                                  <p>
                                    <strong>วินิจฉัย:</strong>{" "}
                                    {[
                                      ...(record.details.diagnosis || []),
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
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-emerald-700 tabular-nums text-sm">
                                  ฿{Number(record.details.total_money || 0).toLocaleString()}
                                </span>
                                <button
                                  onClick={() => setSelectedReceipt(record.details)}
                                  className="text-xs font-semibold text-emerald-700 hover:underline"
                                >
                                  ดูรายการในบิล
                                </button>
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
