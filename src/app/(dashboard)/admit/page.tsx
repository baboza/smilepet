"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  HeartPulse,
  Calendar,
  Pill,
  X,
  Phone,
  LogOut,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  ClipboardList,
  Activity,
  Stethoscope,
  Home,
  Link2,
  Edit,
  Wallet,
  Trash2,
  Syringe,
  ShoppingCart,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, getDocs, query, orderBy, doc, updateDoc, addDoc } from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const fetchRawAdmits = async () => {
  const snap = await getDocs(query(collection(db, "admit_records"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
};

const fetchRawHotelBookings = async () => {
  const snap = await getDocs(query(collection(db, "hotel_bookings"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
};

const getLocalDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split("T")[0];
};

const calculateDays = (inDate: string, outDate: string) => {
  if (!inDate || !outDate || inDate === "-" || outDate === "-") return 0;
  const d1 = new Date(inDate);
  const d2 = new Date(outDate);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  const diff = (d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(1, Math.ceil(diff));
};

export default function AdmitPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("กำลังรักษา");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [editModalData, setEditModalData] = useState<any>(null);
  const [editCageNumber, setEditCageNumber] = useState("");
  const [editSymptoms, setEditSymptoms] = useState("");
  const [editMedications, setEditMedications] = useState("");
  const [editAdmitDate, setEditAdmitDate] = useState("");
  const [editExpectedCheckOut, setEditExpectedCheckOut] = useState("");
  const [editDailyRate, setEditDailyRate] = useState("300");
  const [editIsGsProgram, setEditIsGsProgram] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Installment Payment Modal State
  const [paymentModalData, setPaymentModalData] = useState<any>(null);
  const [payDate, setPayDate] = useState(getLocalDate());
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"โอนเงิน / QR" | "เงินสด">("โอนเงิน / QR");
  const [payNote, setPayNote] = useState("");
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  const [dischargeModalData, setDischargeModalData] = useState<any>(null);
  const [dailyRate, setDailyRate] = useState("300");
  const [boardingCost, setBoardingCost] = useState("");
  const [treatmentCost, setTreatmentCost] = useState("");
  const [alsoCheckoutHotel, setAlsoCheckoutHotel] = useState(true);
  const [dischargeDate, setDischargeDate] = useState(getLocalDate());
  const [dischargeNotes, setDischargeNotes] = useState("");
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const todayStr = useMemo(() => getLocalDate(), []);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: rawRecords, isLoading, refetch } = useQuery({
    queryKey: ["admitRecords"],
    queryFn: fetchRawAdmits,
  });

  const { data: rawHotelBookings, refetch: refetchHotel } = useQuery({
    queryKey: ["hotelCats"],
    queryFn: fetchRawHotelBookings,
  });

  const hotelById = useMemo(() => {
    const map = new Map<string, any>();
    for (const h of rawHotelBookings || []) {
      map.set(h.id, h);
    }
    return map;
  }, [rawHotelBookings]);

  const activeHotelByPetId = useMemo(() => {
    const map = new Map<string, any>();
    for (const h of rawHotelBookings || []) {
      if ((h.status || "เช็คอินแล้ว") === "เช็คอินแล้ว" && h.petId && !map.has(h.petId)) {
        map.set(h.petId, h);
      }
    }
    return map;
  }, [rawHotelBookings]);

  const records = useMemo(() => {
    if (!rawRecords) return [];
    return rawRecords.map((data: any) => {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const admitDate = data.admitDate || "-";
      const status = data.status || "กำลังรักษา";
      const days = calculateDays(admitDate, data.dischargeDate || todayStr);

      const linkedHotel =
        (data.hotelBookingId ? hotelById.get(data.hotelBookingId) : null) ||
        (data.petId ? activeHotelByPetId.get(data.petId) : null) ||
        null;

      const payments: any[] = Array.isArray(data.payments) ? data.payments : [];
      const paidTotal = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const dailyRateNum = Number(data.dailyBoardingRate ?? linkedHotel?.dailyRate ?? 300) || 0;
      const estimatedBoarding = days * dailyRateNum;
      const medText = `${data.medications || ""} ${data.symptoms || ""}`.toLowerCase();
      const isGsProgram =
        typeof data.isGsProgram === "boolean" ? data.isGsProgram : medText.includes("gs");

      return {
        id: data.id,
        petId: data.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petSpecies: pet?.species || "แมว",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        cageNumber: data.cageNumber || "-",
        symptoms: data.symptoms || "-",
        medications: data.medications || "-",
        admitDate,
        expectedCheckOut: data.expectedCheckOut || linkedHotel?.checkOut || "",
        dischargeDate: data.dischargeDate || null,
        dailyBoardingRate: dailyRateNum,
        boardingCost: data.boardingCost || null,
        treatmentCost: data.treatmentCost || null,
        totalCost: data.totalCost || null,
        days,
        isGsProgram,
        payments,
        paidTotal,
        estimatedBoarding,
        isAdmittedToday: admitDate === todayStr,
        status,
        hotelBookingId: linkedHotel?.id || data.hotelBookingId || null,
        hotelStatus: linkedHotel?.status || null,
        hotelRoom: linkedHotel?.roomNumber || null,
      };
    });
  }, [rawRecords, directory, todayStr, hotelById, activeHotelByPetId]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let admittedToday = 0;
    let dischargedCount = 0;
    for (const r of records) {
      if (r.status === "กำลังรักษา") activeCount++;
      else dischargedCount++;
      if (r.isAdmittedToday) admittedToday++;
    }
    return { activeCount, admittedToday, dischargedCount, total: records.length };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== "ทั้งหมด" && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.petName.toLowerCase().includes(q) ||
        rec.owner.toLowerCase().includes(q) ||
        rec.ownerPhone.toLowerCase().includes(q) ||
        rec.cageNumber.toLowerCase().includes(q) ||
        rec.symptoms.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));
  const paginated = filteredRecords.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      setOpenDropdownId(null);
      await updateDoc(doc(db, "admit_records", id), { status: newStatus });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    }
  };

  const openEditModal = (rec: any) => {
    setEditModalData(rec);
    setEditCageNumber(rec.cageNumber === "-" ? "" : rec.cageNumber);
    setEditSymptoms(rec.symptoms === "-" ? "" : rec.symptoms);
    setEditMedications(rec.medications === "-" ? "" : rec.medications);
    setEditAdmitDate(rec.admitDate === "-" ? getLocalDate() : rec.admitDate);
    setEditExpectedCheckOut(rec.expectedCheckOut || "");
    setEditDailyRate(String(rec.dailyBoardingRate ?? 300));
    setEditIsGsProgram(Boolean(rec.isGsProgram));
  };

  const handleEditSubmit = async () => {
    if (!editModalData) return;
    setIsSavingEdit(true);
    try {
      const rateNum = Number(editDailyRate) || 0;
      await updateDoc(doc(db, "admit_records", editModalData.id), {
        cageNumber: editCageNumber.trim() || "-",
        symptoms: editSymptoms.trim() || "-",
        medications: editMedications.trim() || "-",
        admitDate: editAdmitDate || getLocalDate(),
        expectedCheckOut: editExpectedCheckOut || "",
        dailyBoardingRate: rateNum,
        isGsProgram: editIsGsProgram,
        updatedAt: new Date().toISOString(),
      });

      if (editModalData.hotelBookingId) {
        await updateDoc(doc(db, "hotel_bookings", editModalData.hotelBookingId), {
          roomNumber: editCageNumber.trim() || "Admit",
          medicine: editMedications.trim(),
          checkIn: editAdmitDate || getLocalDate(),
          checkOut: editExpectedCheckOut || "",
          dailyRate: rateNum,
        });
      }

      setEditModalData(null);
      await Promise.all([refetch(), refetchHotel()]);
      queryClient.invalidateQueries({ queryKey: ["hotelCats"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการแก้ไขข้อมูล Admit");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openPaymentModal = (rec: any) => {
    const remaining = Math.max(0, (rec.estimatedBoarding || 0) - (rec.paidTotal || 0));
    setPaymentModalData(rec);
    setPayDate(getLocalDate());
    setPayAmount(remaining > 0 ? String(remaining) : "");
    setPayMethod("โอนเงิน / QR");
    setPayNote(rec.isGsProgram ? `งวดที่ ${(rec.payments?.length || 0) + 1} (ฝากเลี้ยง + ยา GS)` : `งวดที่ ${(rec.payments?.length || 0) + 1}`);
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalData) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      alert("กรุณาระบุจำนวนเงินที่รับชำระ");
      return;
    }
    setIsSavingPayment(true);
    try {
      const newEntry = {
        id: `pay-${Date.now()}`,
        date: payDate || getLocalDate(),
        amount: amt,
        method: payMethod,
        note: payNote.trim(),
        createdAt: new Date().toISOString(),
      };
      const updatedPayments = [...(paymentModalData.payments || []), newEntry];
      await updateDoc(doc(db, "admit_records", paymentModalData.id), {
        payments: updatedPayments,
        updatedAt: new Date().toISOString(),
      });
      setPaymentModalData({
        ...paymentModalData,
        payments: updatedPayments,
        paidTotal: updatedPayments.reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0),
      });
      setPayAmount("");
      setPayNote("");
      await refetch();
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึกรับชำระ");
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!paymentModalData) return;
    if (!window.confirm("ต้องการลบรายการชำระเงินงวดนี้ใช่หรือไม่?")) return;
    try {
      const updatedPayments = (paymentModalData.payments || []).filter(
        (p: any) => p.id !== paymentId
      );
      await updateDoc(doc(db, "admit_records", paymentModalData.id), {
        payments: updatedPayments,
        updatedAt: new Date().toISOString(),
      });
      setPaymentModalData({
        ...paymentModalData,
        payments: updatedPayments,
        paidTotal: updatedPayments.reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0),
      });
      await refetch();
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการลบรายการชำระ");
    }
  };

  const openDischargeModal = (rec: any) => {
    const today = getLocalDate();
    const days = calculateDays(rec.admitDate, today);
    const rate = Number(rec.dailyBoardingRate) || 300;
    setDischargeModalData(rec);
    setDischargeDate(today);
    setDailyRate(String(rate));
    setBoardingCost(String(days * rate));
    setTreatmentCost("");
    setAlsoCheckoutHotel(Boolean(rec.hotelBookingId && rec.hotelStatus === "เช็คอินแล้ว"));
    setDischargeNotes("");
  };

  const handleLinkToHotel = async (rec: any) => {
    if (!rec.petId) {
      alert("ไม่พบข้อมูลสัตว์เลี้ยงสำหรับเชื่อมรายการฝากเลี้ยง");
      return;
    }
    setLinkingId(rec.id);
    try {
      const now = new Date();
      const checkInDate = rec.admitDate && rec.admitDate !== "-" ? rec.admitDate : getLocalDate();
      const hotelDoc = await addDoc(collection(db, "hotel_bookings"), {
        petId: rec.petId,
        roomNumber: rec.cageNumber && rec.cageNumber !== "-" ? rec.cageNumber : "Admit",
        checkIn: checkInDate,
        checkOut: getLocalDate(),
        food: "",
        medicine: rec.medications !== "-" ? rec.medications : "",
        medTime: "",
        dailyRate: Number(rec.dailyBoardingRate) || 300,
        admitId: rec.id,
        isAdmitLinked: true,
        status: rec.status === "กลับบ้านแล้ว" ? "เช็คเอาท์แล้ว" : "เช็คอินแล้ว",
        createdAt: now.toISOString(),
      });

      await updateDoc(doc(db, "admit_records", rec.id), {
        hotelBookingId: hotelDoc.id,
      });

      await Promise.all([refetch(), refetchHotel()]);
      queryClient.invalidateQueries({ queryKey: ["hotelCats"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการเชื่อมรายการฝากเลี้ยง");
    } finally {
      setLinkingId(null);
    }
  };

  const handleDischargeSubmit = async () => {
    if (!dischargeModalData) return;
    try {
      const bCost = Number(boardingCost) || 0;
      const tCost = Number(treatmentCost) || 0;
      const grandTotal = bCost + tCost;

      await updateDoc(doc(db, "admit_records", dischargeModalData.id), {
        status: "กลับบ้านแล้ว",
        dischargeDate,
        dailyBoardingRate: Number(dailyRate) || 0,
        boardingCost: String(bCost),
        treatmentCost: String(tCost),
        totalCost: String(grandTotal),
        dischargeNotes,
      });

      if (alsoCheckoutHotel && dischargeModalData.hotelBookingId) {
        await updateDoc(doc(db, "hotel_bookings", dischargeModalData.hotelBookingId), {
          status: "เช็คเอาท์แล้ว",
          actualCheckOut: dischargeDate,
          totalCost: String(bCost),
        });
      }

      setDischargeModalData(null);
      setBoardingCost("");
      setTreatmentCost("");
      setDischargeNotes("");
      setDischargeDate(getLocalDate());
      await Promise.all([refetch(), refetchHotel()]);
      queryClient.invalidateQueries({ queryKey: ["hotelCats"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึกการจำหน่าย");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ผู้ป่วยใน (Admit)"
        subtitle="ติดตามอาการ การให้ยา หมายเลขกรง และการจำหน่ายผู้ป่วยใน"
        actions={
          <Link
            href="/admit/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>รับแอดมิทใหม่</span>
          </Link>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ค้นหาชื่อสัตว์, เจ้าของ, เบอร์โทร, กรง หรืออาการ..."
            className="flex-1 max-w-xl"
          />
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            {["กำลังรักษา", "กลับบ้านแล้ว", "ทั้งหมด"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  statusFilter === st
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="กำลังรักษาอยู่"
            value={isLoading ? "-" : `${stats.activeCount} ราย`}
            subtitle="ผู้ป่วยในปัจจุบัน"
            icon={HeartPulse}
            colorScheme="red"
            onClick={() => setStatusFilter("กำลังรักษา")}
          />
          <StatCard
            title="รับแอดมิทวันนี้"
            value={isLoading ? "-" : stats.admittedToday}
            subtitle="เคสใหม่ของวันนี้"
            icon={Activity}
            colorScheme="orange"
            onClick={() => setStatusFilter("กำลังรักษา")}
          />
          <StatCard
            title="กลับบ้านแล้ว"
            value={isLoading ? "-" : stats.dischargedCount}
            subtitle="จำหน่ายเรียบร้อยแล้ว"
            icon={CheckCircle2}
            colorScheme="mint"
            onClick={() => setStatusFilter("กลับบ้านแล้ว")}
          />
          <StatCard
            title="ประวัติทั้งหมด"
            value={isLoading ? "-" : stats.total}
            subtitle="รวมทุกสถานะ"
            icon={ClipboardList}
            colorScheme="blue"
            onClick={() => setStatusFilter("ทั้งหมด")}
          />
        </div>

        {/* Main Content */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : paginated.length > 0 ? (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">กรง</th>
                      <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                      <th className="py-3 px-4">อาการ & ยาที่ให้</th>
                      <th className="py-3 px-4">วันที่รับเข้า</th>
                      <th className="py-3 px-4">สถานะ</th>
                      <th className="py-3 px-4 text-right">ดำเนินการ</th>
                    </tr>
                  </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200/80">
                            <HeartPulse size={13} /> กรง {rec.cageNumber}
                          </span>
                          {rec.hotelBookingId ? (
                            <Link
                              href={`/hotel/${rec.hotelBookingId}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200/80 transition-colors"
                              title="เปิดหน้าฝากเลี้ยง / บันทึกอาการรายวัน"
                            >
                              <Home size={11} /> ฝากเลี้ยง ({rec.hotelStatus || "เชื่อมแล้ว"})
                            </Link>
                          ) : (
                            <button
                              onClick={() => handleLinkToHotel(rec)}
                              disabled={linkingId === rec.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-orange-700 border border-slate-200 transition-colors disabled:opacity-50"
                            >
                              <Link2 size={11} /> {linkingId === rec.id ? "กำลังเชื่อม..." : "เชื่อมฝากเลี้ยง"}
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {rec.petImageUrl ? (
                            <img
                              src={rec.petImageUrl}
                              alt={rec.petName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-sm shrink-0">
                              {rec.petSpecies === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={rec.ownerId ? `/patients/${rec.ownerId}` : "#"}
                              className="font-semibold text-slate-900 hover:text-red-600 truncate block"
                            >
                              {rec.petName}
                            </Link>
                            <p className="text-xs text-slate-500 truncate">{rec.owner}</p>
                            {rec.ownerPhone && (
                              <a
                                href={`tel:${rec.ownerPhone}`}
                                className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                              >
                                <Phone size={11} /> {rec.ownerPhone}
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {rec.symptoms}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-1">
                          <Pill size={11} className="text-slate-400 shrink-0" />
                          <span className="truncate">{rec.medications}</span>
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-800 tabular-nums">
                          {rec.admitDate}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {rec.days > 0 ? `แอดมิท ${rec.days} วัน` : "-"}
                          {rec.dischargeDate
                            ? ` • ออก ${rec.dischargeDate}`
                            : rec.expectedCheckOut
                              ? ` • คาดว่าออก ${rec.expectedCheckOut}`
                              : " • ดูตามอาการ"}
                        </p>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {rec.isGsProgram && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200/80 tabular-nums">
                              <Syringe size={10} /> GS Day {Math.min(84, Math.max(1, rec.days))}/84
                            </span>
                          )}
                          {rec.paidTotal > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-mint-50 text-mint-700 border border-mint-200/80 tabular-nums">
                              จ่ายแล้ว ฿{rec.paidTotal.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 relative whitespace-nowrap">
                        <button
                          onClick={() =>
                            setOpenDropdownId(openDropdownId === rec.id ? null : rec.id)
                          }
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            rec.status === "กำลังรักษา"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {rec.status}
                        </button>

                        {openDropdownId === rec.id && (
                          <div className="absolute left-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36">
                            <button
                              onClick={() => handleUpdateStatus(rec.id, "กำลังรักษา")}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-red-600 hover:bg-slate-50 border-b border-slate-100"
                            >
                              กำลังรักษา
                            </button>
                            <button
                              onClick={() => {
                                setOpenDropdownId(null);
                                openDischargeModal(rec);
                              }}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              ทำเรื่องจำหน่าย
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5 max-w-[230px] ml-auto">
                          <button
                            onClick={() => openPaymentModal(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-mint-700 bg-mint-50 hover:bg-mint-600 hover:text-white transition-colors"
                          >
                            <Wallet size={13} /> รับชำระ
                          </button>
                          <button
                            onClick={() => openEditModal(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-600 hover:text-white transition-colors"
                          >
                            <Edit size={13} /> แก้ไข
                          </button>
                          {rec.status === "กำลังรักษา" && (
                            <button
                              onClick={() => openDischargeModal(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white transition-colors"
                            >
                              <LogOut size={13} /> จำหน่าย
                            </button>
                          )}
                          {rec.petId && (
                            <Link
                              href={`/pos?petId=${rec.petId}&admitId=${rec.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-600 hover:text-white transition-colors"
                            >
                              <ShoppingCart size={13} /> คิดเงิน
                            </Link>
                          )}
                          {rec.petId && (
                            <Link
                              href={`/opd/new?petId=${rec.petId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <Stethoscope size={13} /> OPD
                            </Link>
                          )}
                          <Link
                            href={rec.ownerId ? `/patients/${rec.ownerId}` : "/patients"}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-800 hover:text-white transition-colors"
                          >
                            แฟ้ม <ChevronRight size={13} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-2.5">
              {paginated.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-red-50 text-red-700 rounded">
                          กรง {rec.cageNumber}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 truncate">{rec.petName}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">เจ้าของ: {rec.owner}</p>
                      {rec.ownerPhone && (
                        <a
                          href={`tel:${rec.ownerPhone}`}
                          className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200/80 tabular-nums"
                        >
                          <Phone size={12} /> {rec.ownerPhone}
                        </a>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        rec.status === "กำลังรักษา"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 bg-slate-50/70 p-2.5 rounded-lg space-y-1">
                    <p className="line-clamp-2">
                      <strong>อาการ:</strong> {rec.symptoms}
                    </p>
                    <p className="line-clamp-1 text-slate-500">
                      <strong>ยา:</strong> {rec.medications}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar size={12} /> รับเข้า {rec.admitDate} ({rec.days} วัน)
                      </span>
                      {rec.hotelBookingId ? (
                        <Link
                          href={`/hotel/${rec.hotelBookingId}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200/80"
                        >
                          <Home size={11} /> ฝากเลี้ยง
                        </Link>
                      ) : (
                        <button
                          onClick={() => handleLinkToHotel(rec)}
                          disabled={linkingId === rec.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200"
                        >
                          <Link2 size={11} /> {linkingId === rec.id ? "กำลังเชื่อม..." : "เชื่อมฝากเลี้ยง"}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => openPaymentModal(rec)}
                        className="font-semibold text-mint-700"
                      >
                        รับชำระ{rec.paidTotal > 0 ? ` (฿${rec.paidTotal.toLocaleString()})` : ""}
                      </button>
                      <button
                        onClick={() => openEditModal(rec)}
                        className="font-semibold text-amber-700"
                      >
                        แก้ไข
                      </button>
                      {rec.status === "กำลังรักษา" && (
                        <button
                          onClick={() => openDischargeModal(rec)}
                          className="font-semibold text-red-600"
                        >
                          ทำเรื่องจำหน่าย
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200/80 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  แสดง {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, filteredRecords.length)} จาก{" "}
                  <strong className="text-slate-900">{filteredRecords.length}</strong> รายการ
                </span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="hidden sm:inline-block border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium text-slate-700 bg-slate-50 outline-none"
                >
                  <option value={20}>20 / หน้า</option>
                  <option value={50}>50 / หน้า</option>
                  <option value={100}>100 / หน้า</option>
                </select>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 font-medium"
                  >
                    <ChevronLeft size={14} /> ก่อนหน้า
                  </button>
                  <span className="px-2.5 font-semibold text-slate-900 tabular-nums">
                    หน้า {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 font-medium"
                  >
                    ถัดไป <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-14 text-center">
            <HeartPulse size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบรายการผู้ป่วยในเงื่อนไขที่เลือก</p>
          </div>
        )}
      </div>

      {/* Edit Admit Modal */}
      {editModalData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">แก้ไขข้อมูลผู้ป่วยใน (Admit)</h3>
                <p className="text-xs text-slate-500">
                  {editModalData.petName} • เจ้าของ: {editModalData.owner}
                </p>
              </div>
              <button
                onClick={() => setEditModalData(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หมายเลขกรง / ห้อง
                  </label>
                  <input
                    type="text"
                    value={editCageNumber}
                    onChange={(e) => setEditCageNumber(e.target.value)}
                    placeholder="เช่น กรง A1"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ค่าฝากเลี้ยง / วัน (บาท)
                  </label>
                  <input
                    type="number"
                    value={editDailyRate}
                    onChange={(e) => setEditDailyRate(e.target.value)}
                    placeholder="300"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  อาการสำคัญ / ข้อควรระวัง
                </label>
                <textarea
                  rows={2}
                  value={editSymptoms}
                  onChange={(e) => setEditSymptoms(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ยาที่ต้องให้ / การรักษา
                </label>
                <textarea
                  rows={2}
                  value={editMedications}
                  onChange={(e) => setEditMedications(e.target.value)}
                  placeholder="เช่น ฉีดยา GS, ป้อนยาฆ่าเชื้อ"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันที่รับเข้า
                  </label>
                  <input
                    type="date"
                    value={editAdmitDate}
                    onChange={(e) => setEditAdmitDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      วันคาดว่าจะออก
                    </label>
                    {editExpectedCheckOut && (
                      <button
                        type="button"
                        onClick={() => setEditExpectedCheckOut("")}
                        className="text-[11px] font-semibold text-slate-500 hover:text-red-600"
                      >
                        ล้างวันที่
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    value={editExpectedCheckOut}
                    onChange={(e) => setEditExpectedCheckOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    เว้นว่างได้หากยังต้องดูตามอาการ
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-purple-50/70 border border-purple-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsGsProgram}
                  onChange={(e) => setEditIsGsProgram(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded"
                />
                <span className="text-xs font-semibold text-purple-900">
                  โปรแกรมฉีดยา GS ต่อเนื่อง (แสดงตัวนับ Day / 84)
                </span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setEditModalData(null)}
                className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleEditSubmit}
                disabled={isSavingEdit}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm disabled:opacity-60"
              >
                {isSavingEdit ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Installment Payment Modal (ตัดยอด / โอนเป็นงวดระหว่างแอดมิท) */}
      {paymentModalData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  รับชำระ / ตัดยอดระหว่างแอดมิท
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentModalData.petName} (กรง {paymentModalData.cageNumber}) •{" "}
                  {paymentModalData.owner}
                </p>
              </div>
              <button
                onClick={() => setPaymentModalData(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-3 rounded-xl border border-slate-200/70">
              <div>
                <p className="text-[11px] text-slate-500">แอดมิทแล้ว</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {paymentModalData.days} วัน
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">ค่าฝากสะสม (~)</p>
                <p className="text-sm font-bold text-orange-700 tabular-nums">
                  ฿{(paymentModalData.estimatedBoarding || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">จ่ายแล้วรวม</p>
                <p className="text-sm font-bold text-mint-700 tabular-nums">
                  ฿{(paymentModalData.paidTotal || 0).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Add Payment Form */}
            <form onSubmit={handleAddPayment} className="space-y-3 bg-mint-50/40 p-3.5 rounded-xl border border-mint-100">
              <p className="text-xs font-bold text-mint-900">+ บันทึกการโอน/รับชำระงวดใหม่</p>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    วันที่รับเงิน
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    ช่องทาง
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="โอนเงิน / QR">โอนเงิน / QR</option>
                    <option value="เงินสด">เงินสด</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    จำนวนเงิน (บาท) *
                  </label>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="เช่น 4500"
                    required
                    className="w-full px-2.5 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    หมายเหตุงวด
                  </label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="เช่น ค่าฝาก 15 วัน"
                    className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isSavingPayment}
                className="w-full py-2.5 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
              >
                {isSavingPayment ? "กำลังบันทึก..." : "บันทึกรับชำระงวดนี้"}
              </button>
            </form>

            {/* Payment History List */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                ประวัติการโอน/ชำระ ({paymentModalData.payments?.length || 0} งวด)
              </p>
              {paymentModalData.payments?.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl max-h-44 overflow-y-auto">
                  {paymentModalData.payments.map((p: any) => (
                    <div
                      key={p.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 tabular-nums">
                          ฿{Number(p.amount || 0).toLocaleString()}{" "}
                          <span className="text-[11px] font-medium text-blue-700">
                            ({p.method})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.date} {p.note ? `• ${p.note}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePayment(p.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"
                        title="ลบงวดนี้"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">
                  ยังไม่มีประวัติการโอนชำระระหว่างแอดมิท
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Discharge Modal */}
      {dischargeModalData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">ทำเรื่องจำหน่ายผู้ป่วย (Discharge)</h3>
              <button
                onClick={() => setDischargeModalData(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-red-50/70 p-3.5 rounded-xl border border-red-100 space-y-1 text-xs">
              <p className="font-bold text-slate-900 text-sm">
                {dischargeModalData.petName} (กรง {dischargeModalData.cageNumber})
              </p>
              <p className="text-slate-600">เจ้าของ: {dischargeModalData.owner}</p>
              <p className="text-slate-600">
                รับเข้า: {dischargeModalData.admitDate} • รวม{" "}
                <strong>{calculateDays(dischargeModalData.admitDate, dischargeDate)} วัน</strong>
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  วันที่จำหน่าย
                </label>
                <input
                  type="date"
                  value={dischargeDate}
                  onChange={(e) => {
                    const newDate = e.target.value;
                    setDischargeDate(newDate);
                    const days = calculateDays(dischargeModalData.admitDate, newDate);
                    setBoardingCost(String(days * (Number(dailyRate) || 0)));
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ค่าฝากเลี้ยง / วัน (บาท)
                  </label>
                  <input
                    type="number"
                    value={dailyRate}
                    onChange={(e) => {
                      const rate = e.target.value;
                      setDailyRate(rate);
                      const days = calculateDays(dischargeModalData.admitDate, dischargeDate);
                      setBoardingCost(String(days * (Number(rate) || 0)));
                    }}
                    placeholder="300"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รวมค่าฝากเลี้ยง (บาท)
                  </label>
                  <input
                    type="number"
                    value={boardingCost}
                    onChange={(e) => setBoardingCost(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm border border-orange-200 rounded-xl bg-orange-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ค่ารักษา / ค่ายา (บาท) เช่น ค่าฉีดยา GS
                </label>
                <input
                  type="number"
                  value={treatmentCost}
                  onChange={(e) => setTreatmentCost(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>

              <div className="space-y-1.5 px-3.5 py-2.5 bg-slate-100 rounded-xl text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">ยอดรวมทั้งหมด</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {((Number(boardingCost) || 0) + (Number(treatmentCost) || 0)).toLocaleString()} บาท
                  </span>
                </div>
                {(dischargeModalData.paidTotal || 0) > 0 && (
                  <>
                    <div className="flex items-center justify-between text-xs text-mint-700">
                      <span>หักที่โอน/จ่ายแล้วระหว่างแอดมิท</span>
                      <span className="font-bold tabular-nums">
                        -{(dischargeModalData.paidTotal || 0).toLocaleString()} บาท
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm pt-1 border-t border-slate-200">
                      <span className="font-bold text-red-700">ยอดคงเหลือที่ต้องชำระเพิ่ม</span>
                      <span className="font-extrabold text-red-700 tabular-nums">
                        {Math.max(
                          0,
                          (Number(boardingCost) || 0) +
                            (Number(treatmentCost) || 0) -
                            (dischargeModalData.paidTotal || 0)
                        ).toLocaleString()}{" "}
                        บาท
                      </span>
                    </div>
                  </>
                )}
              </div>

              {dischargeModalData.hotelBookingId && dischargeModalData.hotelStatus === "เช็คอินแล้ว" && (
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-orange-50/70 border border-orange-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoCheckoutHotel}
                    onChange={(e) => setAlsoCheckoutHotel(e.target.checked)}
                    className="w-4 h-4 accent-orange-600 rounded"
                  />
                  <span className="text-xs font-semibold text-orange-900">
                    เช็คเอาท์รายการฝากเลี้ยง (Cat Hotel) พร้อมกัน
                  </span>
                </label>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หมายเหตุการจำหน่าย / ยากลับบ้าน
                </label>
                <textarea
                  rows={2}
                  value={dischargeNotes}
                  onChange={(e) => setDischargeNotes(e.target.value)}
                  placeholder="ระบุคำแนะนำเพิ่มเติม..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDischargeModalData(null)}
                className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleDischargeSubmit}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm"
              >
                ยืนยันจำหน่าย
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
