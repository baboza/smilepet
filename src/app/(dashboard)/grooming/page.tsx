"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Scissors,
  Clock,
  CheckCircle2,
  Phone,
  Calendar,
  ChevronRight,
  ChevronLeft,
  Play,
  Check,
  Syringe,
  BugOff,
  ShoppingCart,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, getDocs, query, orderBy, doc, updateDoc } from "firebase/firestore";
import { format, isThisWeek, isThisMonth } from "date-fns";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, fetchPetPreventionAlerts, QUERY_KEYS } from "@/lib/queries";

const GROOMING_SERVICES: Record<string, string> = {
  bath: "อาบน้ำ",
  haircut: "ตัดขน",
  nailTrim: "ตัดเล็บ",
  earClean: "เช็ดหู",
  analGland: "บีบต่อมเหม็น",
  teethBrushing: "แปรงฟัน",
  fleaTick: "กำจัดเห็บหมัด",
  spa: "สปา",
};

const fetchRawGrooming = async () => {
  const snap = await getDocs(query(collection(db, "grooming_queues"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
};

const STATUS_STYLE: Record<string, string> = {
  รอดำเนินการ: "bg-blue-50 text-blue-700 border-blue-200",
  กำลังทำ: "bg-amber-50 text-amber-700 border-amber-200",
  เสร็จแล้ว: "bg-mint-50 text-mint-700 border-mint-200",
};

export default function GroomingPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("กำลังทำ");
  const [dateFilter, setDateFilter] = useState<"ทั้งหมด" | "วันนี้" | "สัปดาห์นี้" | "เดือนนี้">("ทั้งหมด");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: rawQueues, isLoading, refetch } = useQuery({
    queryKey: ["groomingQueue"],
    queryFn: fetchRawGrooming,
  });

  const { data: preventionAlerts } = useQuery({
    queryKey: QUERY_KEYS.petPreventionAlerts,
    queryFn: fetchPetPreventionAlerts,
    staleTime: 5 * 60 * 1000,
  });

  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const queues = useMemo(() => {
    if (!rawQueues) return [];
    return rawQueues.map((data: any) => {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const services: string[] = [];
      if (data.services && typeof data.services === "object") {
        for (const [k, v] of Object.entries(data.services)) {
          if (v === true) services.push(GROOMING_SERVICES[k] || k);
        }
      }
      const bookingDate = data.bookingDate || "-";
      const dateObj = bookingDate !== "-" ? new Date(bookingDate) : null;
      const validDate = dateObj && !isNaN(dateObj.getTime()) ? dateObj : null;

      return {
        id: data.id,
        petId: data.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        isDeceased: pet?.status === "เสียชีวิตแล้ว",
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        status: data.status || "รอดำเนินการ",
        receiptNumber: data.receiptNumber || "",
        time: bookingDate,
        isTodayQueue: bookingDate === todayStr,
        dateObj: validDate,
        notes: data.notes || "",
        services,
      };
    });
  }, [rawQueues, directory, todayStr]);

  const stats = useMemo(() => {
    let todayCount = 0;
    let waitingCount = 0;
    let inProgressCount = 0;
    let doneCount = 0;

    for (const q of queues) {
      if (q.isTodayQueue) todayCount++;
      if (q.status === "รอดำเนินการ") waitingCount++;
      else if (q.status === "กำลังทำ") inProgressCount++;
      else if (q.status === "เสร็จแล้ว") doneCount++;
    }
    return { todayCount, waitingCount, inProgressCount, doneCount };
  }, [queues]);

  const filteredQueues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queues.filter((item) => {
      if (statusFilter !== "ทั้งหมด" && item.status !== statusFilter) return false;

      if (dateFilter === "วันนี้" && !item.isTodayQueue) return false;
      if (dateFilter === "สัปดาห์นี้" && (!item.dateObj || !isThisWeek(item.dateObj, { weekStartsOn: 1 }))) {
        return false;
      }
      if (dateFilter === "เดือนนี้" && (!item.dateObj || !isThisMonth(item.dateObj))) {
        return false;
      }

      if (!q) return true;
      return (
        item.petName.toLowerCase().includes(q) ||
        item.owner.toLowerCase().includes(q) ||
        item.ownerPhone.toLowerCase().includes(q) ||
        item.services.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [queues, searchQuery, statusFilter, dateFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredQueues.length / itemsPerPage));
  const paginated = filteredQueues.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      setOpenDropdownId(null);
      await updateDoc(doc(db, "grooming_queues", id), { status: newStatus });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    }
  };

  const getStatusIcon = (status: string) => {
    if (status === "กำลังทำ") return <Scissors size={13} />;
    if (status === "เสร็จแล้ว") return <CheckCircle2 size={13} />;
    return <Clock size={13} />;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="อาบน้ำตัดขน (Grooming)"
        subtitle="จัดการคิวอาบน้ำ ตัดขน สปา และอัปเดตสถานะการทำงานแบบเรียลไทม์"
        actions={
          <Link
            href="/grooming/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>เพิ่มคิวอาบน้ำ</span>
          </Link>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ค้นหาชื่อสัตว์, เจ้าของ, เบอร์โทร หรือรายการบริการ..."
            className="flex-1 max-w-xl"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar">
              {["กำลังทำ", "รอดำเนินการ", "เสร็จแล้ว", "ทั้งหมด"].map((st) => (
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

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl outline-none cursor-pointer"
            >
              <option value="ทั้งหมด">ทุกวันที่</option>
              <option value="วันนี้">เฉพาะวันนี้</option>
              <option value="สัปดาห์นี้">สัปดาห์นี้</option>
              <option value="เดือนนี้">เดือนนี้</option>
            </select>
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="คิวอาบน้ำวันนี้"
            value={isLoading ? "-" : stats.todayCount}
            subtitle="นัดหมายของวันนี้"
            icon={Calendar}
            colorScheme="purple"
            onClick={() => setDateFilter(dateFilter === "วันนี้" ? "ทั้งหมด" : "วันนี้")}
          />
          <StatCard
            title="รอดำเนินการ"
            value={isLoading ? "-" : stats.waitingCount}
            subtitle="รอเริ่มอาบน้ำ/ตัดขน"
            icon={Clock}
            colorScheme="blue"
            onClick={() => setStatusFilter(statusFilter === "รอดำเนินการ" ? "ทั้งหมด" : "รอดำเนินการ")}
          />
          <StatCard
            title="กำลังทำ"
            value={isLoading ? "-" : stats.inProgressCount}
            subtitle="อยู่ในห้องอาบน้ำ/ตัดขน"
            icon={Scissors}
            colorScheme="orange"
            onClick={() => setStatusFilter(statusFilter === "กำลังทำ" ? "ทั้งหมด" : "กำลังทำ")}
          />
          <StatCard
            title="เสร็จแล้ว"
            value={isLoading ? "-" : stats.doneCount}
            subtitle="พร้อมรับกลับบ้าน"
            icon={CheckCircle2}
            colorScheme="mint"
            onClick={() => setStatusFilter(statusFilter === "เสร็จแล้ว" ? "ทั้งหมด" : "เสร็จแล้ว")}
          />
        </div>

        {/* Main Content */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(6)].map((_, i) => (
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
                    <th className="py-3 px-5">วันที่นัด</th>
                    <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                    <th className="py-3 px-4">เบอร์โทรเจ้าของ</th>
                    <th className="py-3 px-4">รายการบริการ</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-5 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 tabular-nums">{q.time}</span>
                          {q.isTodayQueue && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-700 rounded">
                              วันนี้
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {q.petImageUrl ? (
                            <img
                              src={q.petImageUrl}
                              alt={q.petName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center text-sm shrink-0">
                              {q.petSpecies === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={q.ownerId ? `/patients/${q.ownerId}` : "#"}
                              className="font-semibold text-slate-900 hover:text-purple-700 truncate block"
                            >
                              {q.petName}{" "}
                              <span className="text-xs font-normal text-slate-400">
                                ({q.petSpecies})
                              </span>
                            </Link>
                            <p className="text-xs text-slate-500 truncate">{q.owner}</p>
                            {!q.isDeceased && q.petId && preventionAlerts?.get(q.petId) && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {preventionAlerts.get(q.petId)?.vaccine && (
                                  <Link
                                    href={`/vaccine/new?petId=${q.petId}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                    title={`นัด: ${preventionAlerts.get(q.petId)!.vaccine!.dueDate}`}
                                  >
                                    <Syringe size={10} />
                                    {preventionAlerts.get(q.petId)!.vaccine!.diffDays > 0
                                      ? `ขาดวัคซีน ${preventionAlerts.get(q.petId)!.vaccine!.diffDays} วัน`
                                      : "ถึงนัดวัคซีน"}
                                  </Link>
                                )}
                                {preventionAlerts.get(q.petId)?.parasite && (
                                  <Link
                                    href={`/parasite/new?petId=${q.petId}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100"
                                    title={`นัด: ${preventionAlerts.get(q.petId)!.parasite!.dueDate}`}
                                  >
                                    <BugOff size={10} />
                                    {preventionAlerts.get(q.petId)!.parasite!.diffDays > 0
                                      ? `ขาดปรสิต ${preventionAlerts.get(q.petId)!.parasite!.diffDays} วัน`
                                      : "ถึงนัดปรสิต"}
                                  </Link>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {q.ownerPhone ? (
                          <a
                            href={`tel:${q.ownerPhone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={13} />
                            <span>{q.ownerPhone}</span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">ไม่มีเบอร์โทร</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {q.services.length > 0 ? (
                            q.services.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700"
                              >
                                {s}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">ไม่ระบุบริการ</span>
                          )}
                        </div>
                        {q.notes && (
                          <p className="text-[11px] text-slate-400 mt-1 truncate max-w-md">
                            หมายเหตุ: {q.notes}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 relative whitespace-nowrap">
                        <button
                          onClick={() => setOpenDropdownId(openDropdownId === q.id ? null : q.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85 ${
                            STATUS_STYLE[q.status] || "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                        >
                          {getStatusIcon(q.status)}
                          {q.status}
                        </button>

                        {openDropdownId === q.id && (
                          <div className="absolute left-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36">
                            {["รอดำเนินการ", "กำลังทำ", "เสร็จแล้ว"].map((st) => (
                              <button
                                key={st}
                                onClick={() => handleUpdateStatus(q.id, st)}
                                className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t first:border-t-0 border-slate-100"
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {q.status === "รอดำเนินการ" && (
                            <button
                              onClick={() => handleUpdateStatus(q.id, "กำลังทำ")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-500 hover:text-white transition-colors"
                            >
                              <Play size={12} /> เริ่มทำ
                            </button>
                          )}
                          {q.status === "กำลังทำ" && (
                            <button
                              onClick={() => handleUpdateStatus(q.id, "เสร็จแล้ว")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-mint-700 bg-mint-50 hover:bg-mint-600 hover:text-white transition-colors"
                            >
                              <Check size={13} /> เสร็จสิ้น
                            </button>
                          )}
                          {q.status === "เสร็จแล้ว" && q.petId && !q.receiptNumber && (
                            <Link
                              href={`/pos?petId=${q.petId}&groomingId=${q.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <ShoppingCart size={12} /> คิดเงิน
                            </Link>
                          )}
                          {q.receiptNumber && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200">
                              จ่ายแล้ว #{q.receiptNumber}
                            </span>
                          )}
                          <Link
                            href={q.ownerId ? `/patients/${q.ownerId}` : "/patients"}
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
              {paginated.map((q) => (
                <div
                  key={q.id}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5 relative"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {q.petName} ({q.petSpecies})
                      </h3>
                      <p className="text-xs text-slate-500">เจ้าของ: {q.owner}</p>
                      {q.ownerPhone && (
                        <a
                          href={`tel:${q.ownerPhone}`}
                          className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200/80 tabular-nums"
                        >
                          <Phone size={12} /> {q.ownerPhone}
                        </a>
                      )}
                    </div>
                    <button
                      onClick={() => setOpenDropdownId(openDropdownId === q.id ? null : q.id)}
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        STATUS_STYLE[q.status] || "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {getStatusIcon(q.status)}
                      {q.status}
                    </button>
                  </div>

                  {openDropdownId === q.id && (
                    <div className="absolute right-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36">
                      {["รอดำเนินการ", "กำลังทำ", "เสร็จแล้ว"].map((st) => (
                        <button
                          key={st}
                          onClick={() => handleUpdateStatus(q.id, st)}
                          className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t first:border-t-0 border-slate-100"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1">
                      {q.services.map((s) => (
                        <span
                          key={s}
                          className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {q.status === "เสร็จแล้ว" && q.petId && !q.receiptNumber && (
                        <Link
                          href={`/pos?petId=${q.petId}&groomingId=${q.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-700 bg-blue-50"
                        >
                          <ShoppingCart size={11} /> คิดเงิน
                        </Link>
                      )}
                      {q.receiptNumber && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200">
                          จ่ายแล้ว #{q.receiptNumber}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400 tabular-nums">{q.time}</span>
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
                  {Math.min(currentPage * itemsPerPage, filteredQueues.length)} จาก{" "}
                  <strong className="text-slate-900">{filteredQueues.length}</strong> รายการ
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
            <Scissors size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบคิวอาบน้ำตัดขนในเงื่อนไขที่เลือก</p>
          </div>
        )}
      </div>
    </div>
  );
}
