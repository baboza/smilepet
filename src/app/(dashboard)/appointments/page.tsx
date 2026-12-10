"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Calendar as CalendarIcon,
  Clock,
  Phone,
  Stethoscope,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  CalendarClock,
  CalendarDays,
  List,
  Syringe,
  BugOff,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { updateDoc, doc, collection, getDocs, query, orderBy } from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, fetchDoctorsMap, QUERY_KEYS } from "@/lib/queries";

type ViewMode = "list" | "calendar";
type KindFilter = "ทั้งหมด" | "นัดหมาย" | "วัคซีน" | "ปรสิต";

const getLocalDateStr = (d: Date = new Date()) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().split("T")[0];
};

const fetchRawAppointmentsBundle = async () => {
  const [aptSnap, vacSnap, paraSnap] = await Promise.all([
    getDocs(query(collection(db, "appointments"), orderBy("date", "desc"))),
    getDocs(collection(db, "vaccinations")),
    getDocs(collection(db, "parasite_preventions")),
  ]);

  return {
    appointments: aptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    vaccinations: vacSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .filter((v) => Boolean(v.nextAppointmentDate)),
    parasites: paraSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .filter((p) => Boolean(p.nextAppointmentDate)),
  };
};

const STATUS_BADGE: Record<string, string> = {
  ยืนยันแล้ว: "bg-mint-50 text-mint-700 border-mint-200",
  รอยืนยัน: "bg-amber-50 text-amber-700 border-amber-200",
  เสร็จสิ้น: "bg-slate-100 text-slate-700 border-slate-200",
  ยกเลิก: "bg-red-50 text-red-700 border-red-200",
  ครบกำหนด: "bg-blue-50 text-blue-700 border-blue-200",
};

const KIND_BADGE: Record<string, { chip: string; dot: string; calPill: string }> = {
  นัดหมาย: {
    chip: "bg-mint-50 text-mint-700 border-mint-200/80",
    dot: "bg-mint-500",
    calPill: "bg-mint-50 text-mint-800 border-mint-200",
  },
  วัคซีน: {
    chip: "bg-amber-50 text-amber-700 border-amber-200/80",
    dot: "bg-amber-500",
    calPill: "bg-amber-50 text-amber-800 border-amber-200",
  },
  ปรสิต: {
    chip: "bg-teal-50 text-teal-700 border-teal-200/80",
    dot: "bg-teal-500",
    calPill: "bg-teal-50 text-teal-800 border-teal-200",
  },
};

const THAI_WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export default function AppointmentsPage() {
  const queryClient = useQueryClient();
  const todayStr = useMemo(() => getLocalDateStr(), []);

  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [kindFilter, setKindFilter] = useState<KindFilter>("ทั้งหมด");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDate, setFilterDate] = useState("วันนี้");
  const [statusFilter, setStatusFilter] = useState("ทั้งหมด");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Calendar states
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => getLocalDateStr());

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: doctorsMap } = useQuery({
    queryKey: QUERY_KEYS.doctors,
    queryFn: fetchDoctorsMap,
  });

  const { data: rawBundle, isLoading, refetch } = useQuery({
    queryKey: ["appointments-unified"],
    queryFn: fetchRawAppointmentsBundle,
  });

  const unifiedItems = useMemo(() => {
    if (!rawBundle) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + 7);

    const buildDateFlags = (dateStr: string) => {
      const aptDate = new Date(dateStr);
      aptDate.setHours(0, 0, 0, 0);
      const isValidDate = !isNaN(aptDate.getTime());
      return {
        aptDate,
        isValidDate,
        aptTimeMs: isValidDate ? aptDate.getTime() : null,
        isTodayApt: isValidDate && aptDate.getTime() === today.getTime(),
        isTomorrowApt: isValidDate && aptDate.getTime() === tomorrow.getTime(),
        isWeekApt: isValidDate && aptDate >= today && aptDate <= endOfWeek,
        isMonthApt:
          isValidDate &&
          aptDate.getMonth() === today.getMonth() &&
          aptDate.getFullYear() === today.getFullYear(),
      };
    };

    const items: any[] = [];

    // 1. Appointments
    for (const data of rawBundle.appointments) {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const doctorObj = doctorsMap?.get(data.doctorId);
      const flags = buildDateFlags(data.date);

      let displayStatus = data.status;
      if (displayStatus === "pending") displayStatus = "confirmed";
      if (flags.isValidDate && flags.aptDate < today && displayStatus !== "cancelled") {
        displayStatus = "completed";
      }

      let thaiStatus = "ยืนยันแล้ว";
      if (displayStatus === "confirmed") thaiStatus = "ยืนยันแล้ว";
      else if (displayStatus === "completed") thaiStatus = "เสร็จสิ้น";
      else if (displayStatus === "cancelled") thaiStatus = "ยกเลิก";
      else if (displayStatus) thaiStatus = displayStatus;

      items.push({
        id: data.id,
        uid: `apt-${data.id}`,
        kind: "นัดหมาย" as const,
        isEditableAppointment: true,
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
        ...flags,
        doctor: doctorObj
          ? doctorObj.name || doctorObj.displayName || doctorObj.email
          : data.doctorId || "ไม่ระบุแพทย์",
        status: thaiStatus,
      });
    }

    // 2. Vaccination Due Reminders (exclude deceased pets)
    for (const v of rawBundle.vaccinations) {
      const pet = directory?.petsMap.get(v.petId);
      if (pet?.status === "เสียชีวิตแล้ว") continue;
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const flags = buildDateFlags(v.nextAppointmentDate);

      items.push({
        id: v.id,
        uid: `vac-${v.id}`,
        kind: "วัคซีน" as const,
        isEditableAppointment: false,
        petId: v.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        type: v.vaccineName || "นัดฉีดวัคซีน",
        notes: v.date ? `ฉีดล่าสุด ${v.date}` : "",
        date: v.nextAppointmentDate || "-",
        time: "นัดวัคซีน",
        ...flags,
        doctor: "-",
        status: "ครบกำหนด",
      });
    }

    // 3. Parasite Prevention Due Reminders (exclude deceased pets)
    for (const p of rawBundle.parasites) {
      const pet = directory?.petsMap.get(p.petId);
      if (pet?.status === "เสียชีวิตแล้ว") continue;
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const flags = buildDateFlags(p.nextAppointmentDate);

      items.push({
        id: p.id,
        uid: `para-${p.id}`,
        kind: "ปรสิต" as const,
        isEditableAppointment: false,
        petId: p.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        type: p.preventionName || "นัดกำจัดปรสิต",
        notes: p.date ? `ทำล่าสุด ${p.date}` : "",
        date: p.nextAppointmentDate || "-",
        time: "นัดปรสิต",
        ...flags,
        doctor: "-",
        status: "ครบกำหนด",
      });
    }

    return items.sort((a, b) => {
      const dateCmp = String(a.date).localeCompare(String(b.date));
      if (dateCmp !== 0) return dateCmp;
      return String(a.time).localeCompare(String(b.time));
    });
  }, [rawBundle, directory, doctorsMap]);

  const stats = useMemo(() => {
    let todayCount = 0;
    let tomorrowCount = 0;
    let weekCount = 0;
    let vaccineWeekCount = 0;

    for (const item of unifiedItems) {
      if (item.isTodayApt) todayCount++;
      if (item.isTomorrowApt) tomorrowCount++;
      if (item.isWeekApt) {
        weekCount++;
        if (item.kind === "วัคซีน" || item.kind === "ปรสิต") vaccineWeekCount++;
      }
    }
    return { todayCount, tomorrowCount, weekCount, vaccineWeekCount };
  }, [unifiedItems]);

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (kindFilter !== "ทั้งหมด" && item.kind !== kindFilter) return false;
      if (statusFilter !== "ทั้งหมด" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.petName.toLowerCase().includes(q) ||
        item.owner.toLowerCase().includes(q) ||
        item.ownerPhone.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.doctor.toLowerCase().includes(q)
      );
    });
  }, [unifiedItems, kindFilter, statusFilter, searchQuery]);

  const filteredList = useMemo(() => {
    return baseFiltered.filter((item) => {
      if (filterDate === "วันนี้" && !item.isTodayApt) return false;
      if (filterDate === "พรุ่งนี้" && !item.isTomorrowApt) return false;
      if (filterDate === "สัปดาห์นี้" && !item.isWeekApt) return false;
      if (filterDate === "เดือนนี้" && !item.isMonthApt) return false;
      return true;
    });
  }, [baseFiltered, filterDate]);

  // Calendar grid & per-day map
  const itemsByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const item of baseFiltered) {
      if (!item.date || item.date === "-") continue;
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date)!.push(item);
    }
    return map;
  }, [baseFiltered]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];

    // Previous month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({
        dateStr: getLocalDateStr(d),
        dayNum: prevMonthLastDay - i,
        inMonth: false,
      });
    }

    // Current month
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({
        dateStr: getLocalDateStr(d),
        dayNum: day,
        inMonth: true,
      });
    }

    // Next month padding to complete 35 or 42 cells
    const totalCells = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < totalCells) {
      const d = new Date(year, month + 1, nextDay);
      cells.push({
        dateStr: getLocalDateStr(d),
        dayNum: nextDay,
        inMonth: false,
      });
      nextDay++;
    }

    return cells;
  }, [calendarMonth]);

  const selectedDayItems = useMemo(() => {
    return itemsByDate.get(selectedCalendarDate) || [];
  }, [itemsByDate, selectedCalendarDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterDate, statusFilter, kindFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginated = filteredList.slice(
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
        title="ตารางนัดหมาย & ปฏิทินคลินิก"
        subtitle="รวมนัดตรวจ นัดฉีดวัคซีน และนัดกำจัดปรสิตในมุมมองรายการและปฏิทิน"
        actions={
          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === "list"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <List size={14} /> รายการ
              </button>
              <button
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === "calendar"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <CalendarIcon size={14} /> ปฏิทิน
              </button>
            </div>

            <Link
              href={
                viewMode === "calendar"
                  ? `/appointments/new?date=${selectedCalendarDate}`
                  : "/appointments/new"
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus size={16} />
              <span>สร้างนัดหมายใหม่</span>
            </Link>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="ค้นหาชื่อสัตว์, เจ้าของ, เบอร์โทร, รายการนัด หรือแพทย์..."
              className="flex-1 max-w-xl"
            />

            <div className="flex flex-wrap items-center gap-2">
              {/* Kind Filter */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(["ทั้งหมด", "นัดหมาย", "วัคซีน", "ปรสิต"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setKindFilter(k)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      kindFilter === k
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {k}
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
                <option value="ครบกำหนด">ครบกำหนด (วัคซีน/ปรสิต)</option>
                <option value="เสร็จสิ้น">เสร็จสิ้น</option>
                <option value="ยกเลิก">ยกเลิก</option>
              </select>
            </div>
          </div>

          {viewMode === "list" && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit overflow-x-auto hide-scrollbar">
              {["วันนี้", "พรุ่งนี้", "สัปดาห์นี้", "เดือนนี้", "ทั้งหมด"].map((period) => (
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
          )}
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="นัดหมายวันนี้"
            value={isLoading ? "-" : stats.todayCount}
            subtitle="รวมนัดตรวจ วัคซีน และปรสิต"
            icon={CalendarIcon}
            colorScheme="mint"
            onClick={() => {
              setViewMode("list");
              setFilterDate("วันนี้");
            }}
          />
          <StatCard
            title="นัดหมายพรุ่งนี้"
            value={isLoading ? "-" : stats.tomorrowCount}
            subtitle="เตรียมความพร้อมล่วงหน้า"
            icon={CalendarClock}
            colorScheme="blue"
            onClick={() => {
              setViewMode("list");
              setFilterDate("พรุ่งนี้");
            }}
          />
          <StatCard
            title="7 วันข้างหน้า"
            value={isLoading ? "-" : stats.weekCount}
            subtitle="รวมวันนี้และสัปดาห์นี้"
            icon={CalendarDays}
            colorScheme="purple"
            onClick={() => {
              setViewMode("list");
              setFilterDate("สัปดาห์นี้");
            }}
          />
          <StatCard
            title="ครบกำหนดวัคซีน/ปรสิต"
            value={isLoading ? "-" : stats.vaccineWeekCount}
            subtitle="ภายใน 7 วันข้างหน้า"
            icon={CheckCircle2}
            colorScheme="orange"
            onClick={() => setViewMode("calendar")}
          />
        </div>

        {/* Main Content */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : viewMode === "calendar" ? (
          /* Calendar View (Monthly Grid + Selected Day Agenda) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Monthly Calendar Grid (8 cols on desktop) */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              {/* Calendar Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {THAI_MONTHS[calendarMonth.getMonth()]} {calendarMonth.getFullYear() + 543}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-3 mr-2 text-[11px] font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-mint-500" /> นัดหมาย
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500" /> วัคซีน
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-teal-500" /> ปรสิต
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                      setSelectedCalendarDate(todayStr);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold text-mint-700 bg-mint-50 hover:bg-mint-100 rounded-lg transition-colors"
                  >
                    วันนี้
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                    aria-label="เดือนก่อนหน้า"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                    aria-label="เดือนถัดไป"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
                {THAI_WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="py-2 text-center text-[11px] font-bold text-slate-500"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {calendarDays.map((cell) => {
                  const dayItems = itemsByDate.get(cell.dateStr) || [];
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedCalendarDate;

                  return (
                    <button
                      type="button"
                      key={cell.dateStr}
                      onClick={() => setSelectedCalendarDate(cell.dateStr)}
                      className={`min-h-[68px] sm:min-h-[96px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors ${
                        !cell.inMonth ? "bg-slate-50/60 text-slate-400" : "bg-white"
                      } ${
                        isSelected
                          ? "ring-2 ring-inset ring-mint-500 bg-mint-50/30"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold tabular-nums ${
                            isToday
                              ? "bg-mint-600 text-white"
                              : isSelected
                                ? "text-mint-700"
                                : cell.inMonth
                                  ? "text-slate-800"
                                  : "text-slate-400"
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                            {dayItems.length}
                          </span>
                        )}
                      </div>

                      {/* Mobile: color dots | Desktop: compact pills */}
                      {dayItems.length > 0 && (
                        <>
                          <div className="flex sm:hidden flex-wrap gap-1 mt-1">
                            {dayItems.slice(0, 4).map((it) => (
                              <span
                                key={it.uid}
                                className={`w-1.5 h-1.5 rounded-full ${
                                  KIND_BADGE[it.kind]?.dot || "bg-slate-400"
                                }`}
                              />
                            ))}
                          </div>
                          <div className="hidden sm:flex flex-col gap-1 mt-1 w-full">
                            {dayItems.slice(0, 2).map((it) => (
                              <div
                                key={it.uid}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border ${
                                  KIND_BADGE[it.kind]?.calPill ||
                                  "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {it.time !== "-" && it.kind === "นัดหมาย" ? `${it.time} ` : ""}
                                {it.petName}
                              </div>
                            ))}
                            {dayItems.length > 2 && (
                              <span className="text-[10px] font-semibold text-slate-400 px-1">
                                +{dayItems.length - 2} รายการ
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Agenda Panel (4 cols on desktop) */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">รายการประจำวันที่</p>
                  <h3 className="text-sm font-bold text-slate-900 tabular-nums">
                    {selectedCalendarDate}
                    {selectedCalendarDate === todayStr ? " (วันนี้)" : ""}
                  </h3>
                </div>
                <Link
                  href={`/appointments/new?date=${selectedCalendarDate}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-mint-600 hover:bg-mint-700 transition-colors"
                >
                  <Plus size={13} /> นัดวันนี้
                </Link>
              </div>

              {selectedDayItems.length > 0 ? (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-0.5">
                  {selectedDayItems.map((item) => (
                    <div
                      key={item.uid}
                      className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.petImageUrl ? (
                            <img
                              src={item.petImageUrl}
                              alt={item.petName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-sm shrink-0 border border-slate-200">
                              {item.petSpecies === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={item.ownerId ? `/patients/${item.ownerId}` : "#"}
                              className="text-sm font-bold text-slate-900 hover:text-mint-700 truncate block"
                            >
                              {item.petName}
                            </Link>
                            <p className="text-[11px] text-slate-500 truncate">{item.owner}</p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            KIND_BADGE[item.kind]?.chip || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.kind}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-slate-700">
                        {item.type}
                        {item.notes ? ` • ${item.notes}` : ""}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-500 font-semibold tabular-nums">
                          <Clock size={12} /> {item.time}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {item.ownerPhone && (
                            <a
                              href={`tel:${item.ownerPhone}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-mint-50 text-mint-700 font-semibold border border-mint-200/70"
                            >
                              <Phone size={11} /> โทร
                            </a>
                          )}
                          {item.petId && (
                            <Link
                              href={`/opd/new?petId=${item.petId}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold"
                            >
                              <Stethoscope size={11} /> OPD
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                  ไม่มีรายการนัดหมายในวันที่เลือก
                </div>
              )}
            </div>
          </div>
        ) : paginated.length > 0 ? (
          <>
            {/* Desktop Table (List View) */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-visible">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-5">วัน / เวลา</th>
                    <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                    <th className="py-3 px-4">เบอร์โทรเจ้าของ</th>
                    <th className="py-3 px-4">ประเภท & รายการนัด</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-5 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((apt) => (
                    <tr key={apt.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="text-xs font-bold text-slate-900 tabular-nums">
                          {apt.date}
                          {apt.isTodayApt && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-mint-50 text-mint-700 rounded font-bold">
                              วันนี้
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5 tabular-nums">
                          <Clock size={11} className="text-slate-400" /> {apt.time}
                        </p>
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
                              {apt.petName}
                            </Link>
                            <p className="text-xs text-slate-500 truncate">{apt.owner}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {apt.ownerPhone ? (
                          <a
                            href={`tel:${apt.ownerPhone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={13} /> {apt.ownerPhone}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">ไม่มีเบอร์โทร</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              KIND_BADGE[apt.kind]?.chip || "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {apt.kind === "วัคซีน" && <Syringe size={10} />}
                            {apt.kind === "ปรสิต" && <BugOff size={10} />}
                            {apt.kind}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">{apt.type}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                          {apt.doctor !== "-" ? `แพทย์: ${apt.doctor}` : ""}
                          {apt.notes ? `${apt.doctor !== "-" ? " • " : ""}${apt.notes}` : ""}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 relative whitespace-nowrap">
                        {apt.isEditableAppointment ? (
                          <>
                            <button
                              onClick={() =>
                                setOpenDropdownId(openDropdownId === apt.id ? null : apt.id)
                              }
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                                STATUS_BADGE[apt.status] ||
                                "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {apt.status}
                            </button>

                            {openDropdownId === apt.id && (
                              <div className="absolute left-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-32">
                                {["ยืนยันแล้ว", "เสร็จสิ้น", "ยกเลิก"].map((st) => (
                                  <button
                                    key={st}
                                    onClick={() => handleUpdateStatus(apt.id, st)}
                                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-b last:border-b-0 border-slate-100"
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              STATUS_BADGE[apt.status] ||
                              "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {apt.status}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {apt.petId && (
                            <Link
                              href={`/opd/new?petId=${apt.petId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <Stethoscope size={13} /> OPD
                            </Link>
                          )}
                          <Link
                            href={apt.ownerId ? `/patients/${apt.ownerId}` : "/patients"}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-mint-600 hover:text-white transition-colors"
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
                  key={apt.uid}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            KIND_BADGE[apt.kind]?.chip || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {apt.kind}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 truncate">{apt.petName}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {apt.owner} • {apt.type}
                      </p>
                      {apt.ownerPhone && (
                        <a
                          href={`tel:${apt.ownerPhone}`}
                          className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200/80 tabular-nums"
                        >
                          <Phone size={12} /> {apt.ownerPhone}
                        </a>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        STATUS_BADGE[apt.status] || "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {apt.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="tabular-nums">
                      {apt.date} • {apt.time}
                    </span>
                    <Link
                      href={apt.ownerId ? `/patients/${apt.ownerId}` : "/patients"}
                      className="font-semibold text-mint-700"
                    >
                      เปิดแฟ้ม →
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200/80 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  แสดง {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, filteredList.length)} จาก{" "}
                  <strong className="text-slate-900">{filteredList.length}</strong> รายการ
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
