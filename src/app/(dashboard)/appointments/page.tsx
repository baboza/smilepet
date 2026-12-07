"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Calendar as CalendarIcon,
  Clock,
  User,
  Phone,
  Stethoscope,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  CalendarClock,
  CalendarDays,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { updateDoc, doc, collection, getDocs, query, orderBy } from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, fetchDoctorsMap, QUERY_KEYS } from "@/lib/queries";

const fetchRawAppointments = async () => {
  const snap = await getDocs(query(collection(db, "appointments"), orderBy("date", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
};

const STATUS_BADGE: Record<string, string> = {
  ยืนยันแล้ว: "bg-mint-50 text-mint-700 border-mint-200",
  รอยืนยัน: "bg-amber-50 text-amber-700 border-amber-200",
  เสร็จสิ้น: "bg-slate-100 text-slate-700 border-slate-200",
  ยกเลิก: "bg-red-50 text-red-700 border-red-200",
};

export default function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDate, setFilterDate] = useState("ทั้งหมด");
  const [statusFilter, setStatusFilter] = useState("ทั้งหมด");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: doctorsMap } = useQuery({
    queryKey: QUERY_KEYS.doctors,
    queryFn: fetchDoctorsMap,
  });

  const { data: rawAppointments, isLoading, refetch } = useQuery({
    queryKey: ["appointments"],
    queryFn: fetchRawAppointments,
  });

  const appointments = useMemo(() => {
    if (!rawAppointments) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + 7);

    return rawAppointments.map((data: any) => {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const doctorObj = doctorsMap?.get(data.doctorId);

      const aptDate = new Date(data.date);
      aptDate.setHours(0, 0, 0, 0);
      const isValidDate = !isNaN(aptDate.getTime());

      let displayStatus = data.status;
      if (displayStatus === "pending") displayStatus = "confirmed";
      if (isValidDate && aptDate < today && displayStatus !== "cancelled") {
        displayStatus = "completed";
      }

      let thaiStatus = "ยืนยันแล้ว";
      if (displayStatus === "confirmed") thaiStatus = "ยืนยันแล้ว";
      else if (displayStatus === "completed") thaiStatus = "เสร็จสิ้น";
      else if (displayStatus === "cancelled") thaiStatus = "ยกเลิก";
      else if (displayStatus) thaiStatus = displayStatus;

      return {
        id: data.id,
        petId: data.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        type: data.type || "นัดหมายทั่วไป",
        notes: data.notes || "",
        date: data.date || "-",
        time: data.time || "-",
        aptTimeMs: isValidDate ? aptDate.getTime() : null,
        isTodayApt: isValidDate && aptDate.getTime() === today.getTime(),
        isTomorrowApt: isValidDate && aptDate.getTime() === tomorrow.getTime(),
        isWeekApt: isValidDate && aptDate >= today && aptDate <= endOfWeek,
        isMonthApt:
          isValidDate &&
          aptDate.getMonth() === today.getMonth() &&
          aptDate.getFullYear() === today.getFullYear(),
        doctor: doctorObj
          ? doctorObj.name || doctorObj.displayName || doctorObj.email
          : data.doctorId || "ไม่ระบุแพทย์",
        status: thaiStatus,
      };
    });
  }, [rawAppointments, directory, doctorsMap]);

  const stats = useMemo(() => {
    let todayCount = 0;
    let tomorrowCount = 0;
    let weekCount = 0;
    let confirmedCount = 0;

    for (const apt of appointments) {
      if (apt.isTodayApt) todayCount++;
      if (apt.isTomorrowApt) tomorrowCount++;
      if (apt.isWeekApt) weekCount++;
      if (apt.status === "ยืนยันแล้ว") confirmedCount++;
    }
    return { todayCount, tomorrowCount, weekCount, confirmedCount };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((apt) => {
      if (statusFilter !== "ทั้งหมด" && apt.status !== statusFilter) return false;

      if (filterDate === "วันนี้" && !apt.isTodayApt) return false;
      if (filterDate === "พรุ่งนี้" && !apt.isTomorrowApt) return false;
      if (filterDate === "สัปดาห์นี้" && !apt.isWeekApt) return false;
      if (filterDate === "เดือนนี้" && !apt.isMonthApt) return false;

      if (!q) return true;
      return (
        apt.petName.toLowerCase().includes(q) ||
        apt.owner.toLowerCase().includes(q) ||
        apt.ownerPhone.toLowerCase().includes(q) ||
        apt.type.toLowerCase().includes(q) ||
        apt.doctor.toLowerCase().includes(q)
      );
    });
  }, [appointments, searchQuery, filterDate, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterDate, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / itemsPerPage));
  const paginated = filteredAppointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      setOpenDropdownId(null);
      await updateDoc(doc(db, "appointments", id), { status: newStatus });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ตารางนัดหมาย (Appointments)"
        subtitle="จัดการคิวนัดตรวจ ติดตามอาการ ฉีดวัคซีน และสถานะการเข้าพบแพทย์"
        actions={
          <Link
            href="/appointments/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>สร้างนัดหมายใหม่</span>
          </Link>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ค้นหาชื่อสัตว์, เจ้าของ, เบอร์โทร, รายการนัด หรือแพทย์..."
            className="flex-1 max-w-xl"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar">
              {["ทั้งหมด", "วันนี้", "พรุ่งนี้", "สัปดาห์นี้", "เดือนนี้"].map((period) => (
                <button
                  key={period}
                  onClick={() => setFilterDate(period)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    filterDate === period
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl outline-none cursor-pointer"
            >
              <option value="ทั้งหมด">ทุกสถานะ</option>
              <option value="ยืนยันแล้ว">ยืนยันแล้ว</option>
              <option value="เสร็จสิ้น">เสร็จสิ้น</option>
              <option value="ยกเลิก">ยกเลิก</option>
            </select>
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="นัดหมายวันนี้"
            value={isLoading ? "-" : stats.todayCount}
            subtitle="คิวทั้งหมดของวันนี้"
            icon={CalendarIcon}
            colorScheme="mint"
            onClick={() => setFilterDate(filterDate === "วันนี้" ? "ทั้งหมด" : "วันนี้")}
          />
          <StatCard
            title="นัดหมายพรุ่งนี้"
            value={isLoading ? "-" : stats.tomorrowCount}
            subtitle="เตรียมความพร้อมล่วงหน้า"
            icon={CalendarClock}
            colorScheme="blue"
            onClick={() => setFilterDate(filterDate === "พรุ่งนี้" ? "ทั้งหมด" : "พรุ่งนี้")}
          />
          <StatCard
            title="7 วันข้างหน้า"
            value={isLoading ? "-" : stats.weekCount}
            subtitle="รวมวันนี้และสัปดาห์นี้"
            icon={CalendarDays}
            colorScheme="purple"
            onClick={() => setFilterDate(filterDate === "สัปดาห์นี้" ? "ทั้งหมด" : "สัปดาห์นี้")}
          />
          <StatCard
            title="ยืนยันแล้ว (รอเข้าตรวจ)"
            value={isLoading ? "-" : stats.confirmedCount}
            subtitle="สถานะกำลังจะมาถึง"
            icon={CheckCircle2}
            colorScheme="orange"
            onClick={() => setStatusFilter(statusFilter === "ยืนยันแล้ว" ? "ทั้งหมด" : "ยืนยันแล้ว")}
          />
        </div>

        {/* Appointment Table / Cards */}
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
                    <th className="py-3 px-5">วัน / เวลา</th>
                    <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                    <th className="py-3 px-4">รายการนัดหมาย</th>
                    <th className="py-3 px-4">สัตวแพทย์</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-5 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {apt.date}
                          </span>
                          {apt.isTodayApt && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-mint-100 text-mint-700 rounded">
                              วันนี้
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 tabular-nums mt-0.5">{apt.time} น.</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {apt.petImageUrl ? (
                            <img
                              src={apt.petImageUrl}
                              alt={apt.petName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-mint-50 text-mint-700 flex items-center justify-center text-sm shrink-0">
                              {apt.petSpecies === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={apt.ownerId ? `/patients/${apt.ownerId}` : "#"}
                              className="font-semibold text-slate-900 hover:text-mint-700 truncate block"
                            >
                              {apt.petName}{" "}
                              <span className="text-xs font-normal text-slate-400">
                                ({apt.petSpecies})
                              </span>
                            </Link>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="truncate">{apt.owner}</span>
                              {apt.ownerPhone && (
                                <a
                                  href={`tel:${apt.ownerPhone}`}
                                  className="inline-flex items-center gap-0.5 text-slate-400 hover:text-mint-700 tabular-nums shrink-0"
                                >
                                  <Phone size={11} /> {apt.ownerPhone}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-slate-800 truncate">{apt.type}</p>
                        {apt.notes && (
                          <p className="text-xs text-slate-400 truncate mt-0.5">{apt.notes}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 text-xs whitespace-nowrap">
                        {apt.doctor}
                      </td>

                      <td className="py-3.5 px-4 relative whitespace-nowrap">
                        <button
                          onClick={() =>
                            setOpenDropdownId(openDropdownId === apt.id ? null : apt.id)
                          }
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85 transition-opacity ${
                            STATUS_BADGE[apt.status] ||
                            "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                        >
                          {apt.status}
                        </button>
                        {openDropdownId === apt.id && (
                          <div className="absolute left-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36 text-left">
                            <button
                              onClick={() => handleUpdateStatus(apt.id, "confirmed")}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-mint-700 hover:bg-slate-50"
                            >
                              ยืนยันแล้ว
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(apt.id, "completed")}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100"
                            >
                              เสร็จสิ้น
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(apt.id, "cancelled")}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 border-t border-slate-100"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {apt.petId && (
                            <Link
                              href={`/opd/new?petId=${apt.petId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <Stethoscope size={13} /> ตรวจ OPD
                            </Link>
                          )}
                          <Link
                            href={apt.ownerId ? `/patients/${apt.ownerId}` : "/patients"}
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
              {paginated.map((apt) => (
                <div
                  key={apt.id}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5 relative"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {apt.petName} ({apt.petSpecies})
                      </h3>
                      <p className="text-xs text-slate-500">เจ้าของ: {apt.owner}</p>
                    </div>
                    <button
                      onClick={() =>
                        setOpenDropdownId(openDropdownId === apt.id ? null : apt.id)
                      }
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        STATUS_BADGE[apt.status] ||
                        "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {apt.status}
                    </button>
                  </div>

                  {openDropdownId === apt.id && (
                    <div className="absolute right-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36">
                      <button
                        onClick={() => handleUpdateStatus(apt.id, "confirmed")}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-mint-700 hover:bg-slate-50"
                      >
                        ยืนยันแล้ว
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(apt.id, "completed")}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100"
                      >
                        เสร็จสิ้น
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(apt.id, "cancelled")}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 border-t border-slate-100"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <CalendarIcon size={13} /> {apt.date}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock size={13} /> {apt.time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User size={13} /> {apt.doctor}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200/80 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  แสดง {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, filteredAppointments.length)} จาก{" "}
                  <strong className="text-slate-900">{filteredAppointments.length}</strong> รายการ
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
            <CalendarIcon size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบรายการนัดหมายในเงื่อนไขที่เลือก</p>
          </div>
        )}
      </div>
    </div>
  );
}
