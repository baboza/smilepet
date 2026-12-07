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
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, getDocs, query, orderBy, doc, updateDoc } from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const fetchRawAdmits = async () => {
  const snap = await getDocs(query(collection(db, "admit_records"), orderBy("createdAt", "desc")));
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
  const [dischargeModalData, setDischargeModalData] = useState<any>(null);
  const [totalCost, setTotalCost] = useState("");
  const [dischargeDate, setDischargeDate] = useState(getLocalDate());
  const [dischargeNotes, setDischargeNotes] = useState("");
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

  const records = useMemo(() => {
    if (!rawRecords) return [];
    return rawRecords.map((data: any) => {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const admitDate = data.admitDate || "-";
      const status = data.status || "กำลังรักษา";
      const days = calculateDays(admitDate, data.dischargeDate || todayStr);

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
        dischargeDate: data.dischargeDate || null,
        totalCost: data.totalCost || null,
        days,
        isAdmittedToday: admitDate === todayStr,
        status,
      };
    });
  }, [rawRecords, directory, todayStr]);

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

  const handleDischargeSubmit = async () => {
    if (!dischargeModalData) return;
    try {
      await updateDoc(doc(db, "admit_records", dischargeModalData.id), {
        status: "กลับบ้านแล้ว",
        dischargeDate,
        totalCost: totalCost || "0",
        dischargeNotes,
      });
      setDischargeModalData(null);
      setTotalCost("");
      setDischargeNotes("");
      setDischargeDate(getLocalDate());
      refetch();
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
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-visible">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-5">กรง</th>
                    <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                    <th className="py-3 px-4">เบอร์โทรเจ้าของ</th>
                    <th className="py-3 px-4">อาการ & ยาที่ให้</th>
                    <th className="py-3 px-4">วันที่รับเข้า</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-5 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200/80">
                          <HeartPulse size={13} /> กรง {rec.cageNumber}
                        </span>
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
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {rec.ownerPhone ? (
                          <a
                            href={`tel:${rec.ownerPhone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={13} /> {rec.ownerPhone}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">ไม่มีเบอร์โทร</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-sm">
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
                          {rec.dischargeDate ? ` • ออก ${rec.dischargeDate}` : ""}
                        </p>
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
                                setDischargeModalData(rec);
                                setDischargeDate(getLocalDate());
                                setTotalCost("");
                                setDischargeNotes("");
                              }}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              ทำเรื่องจำหน่าย
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {rec.status === "กำลังรักษา" && (
                            <button
                              onClick={() => {
                                setDischargeModalData(rec);
                                setDischargeDate(getLocalDate());
                                setTotalCost("");
                                setDischargeNotes("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white transition-colors"
                            >
                              <LogOut size={13} /> จำหน่าย
                            </button>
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
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar size={12} /> รับเข้า {rec.admitDate} ({rec.days} วัน)
                    </span>
                    {rec.status === "กำลังรักษา" && (
                      <button
                        onClick={() => {
                          setDischargeModalData(rec);
                          setDischargeDate(getLocalDate());
                          setTotalCost("");
                          setDischargeNotes("");
                        }}
                        className="font-semibold text-red-600"
                      >
                        ทำเรื่องจำหน่าย
                      </button>
                    )}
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
                  onChange={(e) => setDischargeDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ค่ารักษารวม (บาท)
                </label>
                <input
                  type="number"
                  value={totalCost}
                  onChange={(e) => setTotalCost(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>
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
