"use client";

import { useMemo, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  Calendar,
  Home,
  Scissors,
  DollarSign,
  Activity,
  Dog,
  Cat,
  HeartPulse,
  Search,
  Syringe,
  BugOff,
  Stethoscope,
  UserPlus,
  ArrowUpRight,
  Clock,
  Bell,
  Phone,
  AlertTriangle,
  Receipt,
  ShoppingCart,
  Banknote,
  QrCode,
  TrendingUp,
  TrendingDown,
  PawPrint,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, doc, query, where, getDocs, getCountFromServer, onSnapshot, updateDoc } from "firebase/firestore";
import { startOfDay, format } from "date-fns";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { db } from "@/lib/firebase/config";
import { useAuth } from "@/features/auth/contexts/AuthContext";
import { StatCard } from "@/components/ui/StatCard";
import { WebTrafficWidget } from "@/components/analytics/WebTrafficWidget";
import { PageHeader } from "@/components/ui/PageHeader";
import { useSearchStore } from "@/components/ui/GlobalSearchModal";
import { fetchClinicSettings, fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const PetAvatar = ({
  imageUrl,
  name,
  species,
  bgClass = "bg-slate-100",
}: {
  imageUrl: string | null;
  name: string;
  species?: string;
  bgClass?: string;
}) => {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
      />
    );
  }
  return (
    <div className={`w-9 h-9 rounded-full ${bgClass} flex items-center justify-center text-sm shrink-0`}>
      {species === "แมว" ? "🐱" : "🐶"}
    </div>
  );
};

const calculateDays = (inDate: string, outDate: string) => {
  if (!inDate || !outDate || inDate === "-" || outDate === "-") return 0;
  const d1 = new Date(inDate);
  const d2 = new Date(outDate);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  const diff = (d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(1, Math.ceil(diff));
};

const getBangkokDateKey = (isoOrDate: string | Date = new Date()) => {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
};

const shiftBangkokDateKey = (dateKey: string, deltaDays: number) => {
  const base = new Date(`${dateKey}T12:00:00+07:00`);
  if (isNaN(base.getTime())) return dateKey;
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return getBangkokDateKey(base);
};

const getBangkokDayBoundsIso = (dateKey: string) => ({
  startIso: new Date(`${dateKey}T00:00:00+07:00`).toISOString(),
  endIso: new Date(`${dateKey}T23:59:59.999+07:00`).toISOString(),
});

const fetchDashboardOperational = async (targetDateKey?: string) => {
  const todayStr = targetDateKey || getBangkokDateKey(new Date());
  const { startIso: todayStart, endIso: todayEnd } = getBangkokDayBoundsIso(todayStr);

  const sevenDaysAgoStr = shiftBangkokDateKey(todayStr, -6);
  const thirtyDaysIso = getBangkokDayBoundsIso(shiftBangkokDateKey(todayStr, -30)).startIso;

  const dueStartStr = shiftBangkokDateKey(todayStr, -7);
  const dueEndStr = shiftBangkokDateKey(todayStr, 14);

  // Single parallel batch — zero waterfalls!
  const [
    opdCountSnap,
    aptCountSnap,
    boardingCountSnap,
    groomingCountSnap,
    admitCountSnap,
    vaccineCountSnap,
    parasiteCountSnap,
    aptTodaySnap,
    admitActiveSnap,
    boardingActiveSnap,
    groomingTodaySnap,
    opdDocs,
    vacDocs,
    paraDocs,
    groomDocs,
    vacDueSnap,
    paraDueSnap,
    gsDocs,
    billSnap,
  ] = await Promise.all([
    getCountFromServer(
      query(
        collection(db, "opd_records"),
        where("createdAt", ">=", todayStart),
        where("createdAt", "<=", todayEnd)
      )
    ),
    getCountFromServer(query(collection(db, "appointments"), where("date", "==", todayStr))),
    getCountFromServer(query(collection(db, "hotel_bookings"), where("status", "==", "เช็คอินแล้ว"))),
    getCountFromServer(query(collection(db, "grooming_queues"), where("bookingDate", "==", todayStr))),
    getCountFromServer(query(collection(db, "admit_records"), where("status", "==", "กำลังรักษา"))),
    getCountFromServer(query(collection(db, "vaccinations"), where("date", "==", todayStr))),
    getCountFromServer(query(collection(db, "parasite_preventions"), where("date", "==", todayStr))),
    getDocs(query(collection(db, "appointments"), where("date", "==", todayStr))),
    getDocs(query(collection(db, "admit_records"), where("status", "==", "กำลังรักษา"))),
    getDocs(query(collection(db, "hotel_bookings"), where("status", "==", "เช็คอินแล้ว"))),
    getDocs(query(collection(db, "grooming_queues"), where("bookingDate", "==", todayStr))),
    getDocs(
      query(
        collection(db, "opd_records"),
        where("createdAt", ">=", thirtyDaysIso),
        where("createdAt", "<=", todayEnd)
      )
    ),
    getDocs(
      query(
        collection(db, "vaccinations"),
        where("createdAt", ">=", thirtyDaysIso),
        where("createdAt", "<=", todayEnd)
      )
    ),
    getDocs(
      query(
        collection(db, "parasite_preventions"),
        where("createdAt", ">=", thirtyDaysIso),
        where("createdAt", "<=", todayEnd)
      )
    ),
    getDocs(
      query(
        collection(db, "grooming_queues"),
        where("createdAt", ">=", thirtyDaysIso),
        where("createdAt", "<=", todayEnd)
      )
    ),
    getDocs(
      query(
        collection(db, "vaccinations"),
        where("nextAppointmentDate", ">=", dueStartStr),
        where("nextAppointmentDate", "<=", dueEndStr)
      )
    ),
    getDocs(
      query(
        collection(db, "parasite_preventions"),
        where("nextAppointmentDate", ">=", dueStartStr),
        where("nextAppointmentDate", "<=", dueEndStr)
      )
    ),
    getDocs(
      query(
        collection(db, "gs_records"),
        where("date", ">=", sevenDaysAgoStr),
        where("date", "<=", todayStr)
      )
    ),
    getDocs(collection(db, "linked_receipts")),
  ]);

  const extractDayMonth = (data: any, dateField = "date") => {
    const dateVal = data[dateField];
    if (dateVal) {
      if (dateVal.includes("-")) {
        const parts = dateVal.split("-");
        if (parts.length >= 3) return `${parts[2].substring(0, 2)}/${parts[1]}`;
      } else if (dateVal.includes("/")) {
        const parts = dateVal.split("/");
        if (parts.length >= 2) return `${parts[0].padStart(2, "0")}/${parts[1].padStart(2, "0")}`;
      }
    }
    if (data.createdAt) {
      const bkkKey = getBangkokDateKey(data.createdAt);
      if (bkkKey) {
        const [, mm, dd] = bkkKey.split("-");
        return `${dd}/${mm}`;
      }
    }
    return null;
  };

  const casesByDay: Record<string, { opd: number; vaccine: number; parasite: number; grooming: number }> = {};
  for (let i = 0; i < 7; i++) {
    const dk = shiftBangkokDateKey(sevenDaysAgoStr, i);
    const [, mm, dd] = dk.split("-");
    casesByDay[`${dd}/${mm}`] = { opd: 0, vaccine: 0, parasite: 0, grooming: 0 };
  }

  opdDocs.forEach((doc) => {
    const key = extractDayMonth(doc.data());
    if (key && casesByDay[key]) casesByDay[key].opd++;
  });
  gsDocs.forEach((doc) => {
    const key = extractDayMonth(doc.data());
    if (key && casesByDay[key]) casesByDay[key].opd++;
  });
  vacDocs.forEach((doc) => {
    const key = extractDayMonth(doc.data());
    if (key && casesByDay[key]) casesByDay[key].vaccine++;
  });
  paraDocs.forEach((doc) => {
    const key = extractDayMonth(doc.data());
    if (key && casesByDay[key]) casesByDay[key].parasite++;
  });
  groomDocs.forEach((doc) => {
    const key = extractDayMonth(doc.data(), "bookingDate");
    if (key && casesByDay[key]) casesByDay[key].grooming++;
  });

  const chartData = Object.entries(casesByDay).map(([name, c]) => ({
    name,
    OPD: c.opd,
    Vaccine: c.vaccine,
    Parasite: c.parasite,
    Grooming: c.grooming,
  }));

  const rawGsToday = gsDocs.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }))
    .filter((g) => g.date === todayStr)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  const rawOpdsToday = opdDocs.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }))
    .filter((o) => {
      const c = o.createdAt || "";
      return c >= todayStart && c <= todayEnd;
    })
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  const opdReceiptNumbers = new Set(
    rawOpdsToday.map((o) => String(o.receiptNumber || "")).filter(Boolean)
  );

  const rawBillsToday = billSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }))
    .filter((b) => {
      const dt = b.receipt_date || b.linkedAt || "";
      if (dt < todayStart || dt > todayEnd) return false;
      const rNo = String(b.receipt_number || b.id);
      if (b.opdRecordId || b.groomingQueueId || opdReceiptNumbers.has(rNo)) return false;
      return true;
    })
    .sort((a, b) => (b.receipt_date || b.linkedAt || "").localeCompare(a.receipt_date || a.linkedAt || ""));

  return {
    counts: {
      patientsToday: opdCountSnap.data().count + rawGsToday.length + rawBillsToday.length,
      appointmentsToday: aptCountSnap.data().count,
      boarding: boardingCountSnap.data().count,
      grooming: groomingCountSnap.data().count,
      admitted: admitCountSnap.data().count,
      vaccineToday: vaccineCountSnap.data().count,
      parasiteToday: parasiteCountSnap.data().count,
    },
    rawAppointments: aptTodaySnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    rawAdmits: admitActiveSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    rawBoardings: boardingActiveSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    rawGroomings: groomingTodaySnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    rawOpdsToday,
    rawGsToday,
    rawBillsToday,
    rawDueReminders: [
      ...vacDueSnap.docs.map((d) => ({
        id: `vac-${d.id}`,
        kind: "วัคซีน" as const,
        petId: (d.data() as any).petId,
        label: (d.data() as any).vaccineName || "ฉีดวัคซีน",
        dueDate: (d.data() as any).nextAppointmentDate,
      })),
      ...paraDueSnap.docs.map((d) => ({
        id: `para-${d.id}`,
        kind: "ปรสิต" as const,
        petId: (d.data() as any).petId,
        label: (d.data() as any).preventionName || "กำจัดปรสิต",
        dueDate: (d.data() as any).nextAppointmentDate,
      })),
    ],
    chartData,
  };
};

const fetchTodayLoyverseRevenue = async (targetDateKey?: string) => {
  try {
    const todayKey = targetDateKey || getBangkokDateKey(new Date());
    const minDateKey = shiftBangkokDateKey(todayKey, -6);
    const minIso = getBangkokDayBoundsIso(minDateKey).startIso.split(".")[0] + "Z";

    const nowMs = Date.now();
    const targetEndMs = new Date(getBangkokDayBoundsIso(todayKey).endIso).getTime();
    const effectiveMaxMs = Math.min(nowMs, targetEndMs);
    const maxIso = new Date(effectiveMaxMs).toISOString().split(".")[0] + "Z";

    const res = await fetch(
      `/api/loyverse/receipts?min=${encodeURIComponent(minIso)}&max=${encodeURIComponent(maxIso)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const receipts: any[] = Array.isArray(data.receipts) ? data.receipts : [];

    const yesterdayKey = shiftBangkokDateKey(todayKey, -1);

    let totalRevenue = 0;
    let receiptCount = 0;
    let cashRevenue = 0;
    let transferRevenue = 0;
    let otherRevenue = 0;
    let yesterdayRevenue = 0;
    let last7Total = 0;

    for (const r of receipts) {
      if (r.receipt_type === "REFUND") continue;
      const amt = Number(r.total_money || 0);
      const rKey = getBangkokDateKey(r.receipt_date || r.created_at);
      last7Total += amt;

      if (rKey === yesterdayKey) {
        yesterdayRevenue += amt;
      }

      if (rKey === todayKey) {
        totalRevenue += amt;
        receiptCount++;

        const payments: any[] = Array.isArray(r.payments) ? r.payments : [];
        if (payments.length === 0) {
          otherRevenue += amt;
        } else {
          for (const p of payments) {
            const pAmt = Number(p.money_amount ?? amt);
            const name = String(p.name || p.type || "").toLowerCase();
            if (name.includes("สด") || name.includes("cash")) {
              cashRevenue += pAmt;
            } else if (
              name.includes("โอน") ||
              name.includes("qr") ||
              name.includes("prompt") ||
              name.includes("พร้อมเพย์") ||
              name.includes("transfer") ||
              name.includes("bank")
            ) {
              transferRevenue += pAmt;
            } else {
              otherRevenue += pAmt;
            }
          }
        }
      }
    }

    const avg7DayRevenue = Math.round(last7Total / 7);
    const diffPercent =
      yesterdayRevenue > 0
        ? Math.round(((totalRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
        : null;

    return {
      totalRevenue,
      receiptCount,
      cashRevenue,
      transferRevenue,
      otherRevenue,
      yesterdayRevenue,
      avg7DayRevenue,
      diffPercent,
    };
  } catch {
    return null;
  }
};

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { openSearch } = useSearchStore();
  const [updatingGroomId, setUpdatingGroomId] = useState<string | null>(null);
  const bkkTodayKey = useMemo(() => getBangkokDateKey(new Date()), []);
  const bkkYesterdayKey = useMemo(() => shiftBangkokDateKey(bkkTodayKey, -1), [bkkTodayKey]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getBangkokDateKey(new Date()));

  const handleGroomingStatusChange = async (id: string, nextStatus: string) => {
    setUpdatingGroomId(id);
    try {
      await updateDoc(doc(db, "grooming_queues", id), { status: nextStatus });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
      queryClient.invalidateQueries({ queryKey: ["groomingQueues"] });
    } catch (error) {
      console.error("Update grooming status error:", error);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะคิวอาบน้ำ");
    } finally {
      setUpdatingGroomId(null);
    }
  };

  const { data: clinic } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    staleTime: 10 * 60 * 1000,
  });

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: ops, isLoading: opsLoading } = useQuery({
    queryKey: ["dashboard-operational", selectedDateKey],
    queryFn: () => fetchDashboardOperational(selectedDateKey),
  });

  // Independent non-blocking Loyverse revenue query (auto-refresh every 30s)
  const { data: todayRevenue, isLoading: revLoading } = useQuery({
    queryKey: ["dashboard-loyverse-today", selectedDateKey],
    queryFn: () => fetchTodayLoyverseRevenue(selectedDateKey),
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: false,
  });

  // Realtime full-collection onSnapshot listeners removed to prevent 10,000+ Firestore reads per dashboard load.
  // Dashboard data refreshes cleanly via React Query cache and manual refresh.

  // Compute pet demographics from shared cached directory (zero extra Firestore reads)
  const petStats = useMemo(() => {
    const stats = {
      total: directory?.pets.length || 0,
      active: 0,
      deceased: 0,
      dogs: 0,
      cats: 0,
      male: 0,
      female: 0,
      sterilized: 0,
      notSterilized: 0,
      avgAge: "0",
    };
    if (!directory) return stats;

    let totalAgeYears = 0;
    let validAgeCount = 0;
    const currentYear = new Date().getFullYear();

    for (const p of directory.pets) {
      if (p.status === "เสียชีวิตแล้ว") stats.deceased++;
      else stats.active++;

      if (p.species === "สุนัข") stats.dogs++;
      else if (p.species === "แมว") stats.cats++;

      if (p.sex === "ผู้") stats.male++;
      else if (p.sex === "เมีย") stats.female++;

      if (p.sterilization === "ทำแล้ว" || p.sterilization === "ทำหมันแล้ว") stats.sterilized++;
      else if (p.sterilization === "ยัง" || p.sterilization === "ยังไม่ทำ") stats.notSterilized++;

      if (p.birthDate) {
        const parts = p.birthDate.split("/");
        if (parts.length === 3) {
          let year = parseInt(parts[2], 10);
          if (year > 2500) year -= 543;
          const age = currentYear - year;
          if (age >= 0 && age < 50) {
            totalAgeYears += age;
            validAgeCount++;
          }
        }
      }
    }

    stats.avgAge = validAgeCount > 0 ? (totalAgeYears / validAgeCount).toFixed(1) : "0";
    return stats;
  }, [directory]);

  // Resolve today's agenda & due reminders via O(1) Map lookup
  const agenda = useMemo(() => {
    if (!ops || !directory) {
      return {
        appointments: [],
        admits: [],
        boardings: [],
        groomings: [],
        opdsToday: [],
        reminders: [],
        alerts: { dueCheckoutToday: 0, overdueReminders: 0 },
      };
    }
    const todayStr = selectedDateKey;

    const appointments = ops.rawAppointments
      .map((a: any) => {
        const pet = directory.petsMap.get(a.petId);
        const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
        return {
          id: a.id,
          petName: pet?.name || "ไม่ทราบชื่อ",
          petSpecies: pet?.species || "สุนัข",
          petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
          ownerName: owner?.name || "ไม่ทราบ",
          ownerId: owner?.id || null,
          type: a.type || "นัดหมาย",
          time: a.time || "-",
          status: a.status || "ยืนยันแล้ว",
        };
      })
      .sort((a: any, b: any) => a.time.localeCompare(b.time));

    const admits = ops.rawAdmits.map((ad: any) => {
      const pet = directory.petsMap.get(ad.petId);
      const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
      const admitDate = ad.admitDate || "-";
      return {
        id: ad.id,
        petName: pet?.name || "ไม่ทราบชื่อ",
        petSpecies: pet?.species || "แมว",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || "ไม่ทราบ",
        ownerId: owner?.id || null,
        reason: ad.symptoms || ad.reason || "แอดมิท",
        medications: ad.medications || "",
        room: ad.cageNumber || ad.room || "-",
        daysAdmitted: calculateDays(admitDate, todayStr),
        hasHotel: Boolean(ad.hotelBookingId),
      };
    });

    const boardings = (ops.rawBoardings || [])
      .map((b: any) => {
        const pet = directory.petsMap.get(b.petId);
        const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
        const checkIn = b.checkIn || "-";
        const checkOut = b.checkOut || "-";
        const daysStayed = calculateDays(checkIn, todayStr);
        return {
          id: b.id,
          petName: pet?.name || "ไม่ทราบชื่อ",
          petSpecies: pet?.species || "แมว",
          petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
          ownerName: owner?.name || "ไม่ทราบ",
          ownerId: owner?.id || null,
          room: b.roomNumber || "-",
          checkIn,
          checkOut,
          daysStayed,
          isDueToday: checkOut === todayStr,
          isOverdueOut: checkOut !== "-" && checkOut < todayStr,
          isAdmitLinked: Boolean(b.isAdmitLinked || b.admitId),
        };
      })
      .sort((a: any, b: any) => b.daysStayed - a.daysStayed);

    const groomings = (ops.rawGroomings || []).map((g: any) => {
      const pet = directory.petsMap.get(g.petId);
      const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
      return {
        id: g.id,
        petName: pet?.name || g.petName || "ไม่ทราบชื่อ",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || g.ownerName || "ไม่ทราบ",
        ownerId: owner?.id || null,
        service: g.serviceType || g.service || "อาบน้ำตัดขน",
        time: g.bookingTime || g.time || "-",
        status: g.status || "รอคิว",
      };
    });

    const opdsToday = (ops.rawOpdsToday || []).map((o: any) => {
      const pet = directory.petsMap.get(o.petId);
      const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
      const diagList = Array.isArray(o.diagnosis)
        ? o.diagnosis
        : typeof o.diagnosis === "string" && o.diagnosis.trim()
          ? [o.diagnosis.trim()]
          : [];
      const summary = [...diagList, o.diagnosisOthers].filter(Boolean).join(", ");
      const timeStr = o.createdAt
        ? new Date(o.createdAt).toLocaleTimeString("th-TH", {
            timeZone: "Asia/Bangkok",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "-";
      return {
        id: o.id,
        petName: pet?.name || "ไม่ทราบชื่อ",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || "ไม่ทราบ",
        ownerId: owner?.id || null,
        title: o.treatmentType || "ตรวจรักษา (OPD)",
        summary: summary || "บันทึกการตรวจรักษา",
        time: timeStr,
      };
    });

    const gsToday = (ops.rawGsToday || []).map((g: any) => {
      const pet = directory.petsMap.get(g.petId);
      const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
      const summaryParts = [
        `เข็มที่ ${g.dayNumber || "-"}`,
        g.site || null,
        g.doseMl ? `${g.doseMl} ml` : null,
      ].filter(Boolean);
      return {
        id: `gs-${g.id}`,
        isGs: true,
        petName: pet?.name || "ไม่ทราบชื่อ",
        petSpecies: pet?.species || "แมว",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || "ไม่ทราบ",
        ownerId: owner?.id || null,
        title: "ฉีด GS-441524",
        summary: summaryParts.join(" • "),
        time: g.autoDaily ? "อัตโนมัติ" : "ฉีด GS",
      };
    });

    const billsToday = (ops.rawBillsToday || []).map((b: any) => {
      const pet = directory.petsMap.get(b.petId);
      const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
      const lineItems = Array.isArray(b.line_items) ? b.line_items : [];
      const itemsSummary = lineItems
        .map((it: any) => {
          const name = it.item_name || it.name || "รายการ";
          const qty = it.quantity || 1;
          return qty > 1 ? `${name} x${qty}` : name;
        })
        .join(", ");
      const dt = b.receipt_date || b.linkedAt;
      const timeStr = dt
        ? new Date(dt).toLocaleTimeString("th-TH", {
            timeZone: "Asia/Bangkok",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "-";
      return {
        id: `bill-${b.id}`,
        isBill: true,
        petName: pet?.name || b.petName || "ไม่ทราบชื่อ",
        petSpecies: pet?.species || b.petSpecies || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || b.ownerName || "ไม่ทราบ",
        ownerId: owner?.id || b.ownerId || null,
        title: `บิล #${b.receipt_number || b.id}`,
        summary: itemsSummary || `฿${Number(b.total_money || 0).toLocaleString()}`,
        time: timeStr,
      };
    });

    const combinedOpdsToday = [...opdsToday, ...gsToday, ...billsToday];

    const reminders = (ops.rawDueReminders || [])
      .filter((r: any) => {
        const pet = directory.petsMap.get(r.petId);
        return pet?.status !== "เสียชีวิตแล้ว";
      })
      .map((r: any) => {
        const pet = directory.petsMap.get(r.petId);
        const owner = pet ? directory.ownersMap.get(pet.ownerId) : undefined;
        return {
          id: r.id,
          kind: r.kind,
          label: r.label,
          dueDate: r.dueDate,
          isOverdue: r.dueDate < todayStr,
          petName: pet?.name || "ไม่ทราบชื่อ",
          petSpecies: pet?.species || "สุนัข",
          petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
          ownerName: owner?.name || "ไม่ทราบ",
          ownerPhone: owner?.phone || "",
          ownerId: owner?.id || null,
        };
      })
      .sort((a: any, b: any) => a.dueDate.localeCompare(b.dueDate));

    const dueCheckoutToday = boardings.filter((b: any) => b.isDueToday || b.isOverdueOut).length;
    const overdueReminders = reminders.filter((r: any) => r.isOverdue).length;

    return {
      appointments,
      admits,
      boardings,
      groomings,
      opdsToday: combinedOpdsToday,
      reminders,
      alerts: { dueCheckoutToday, overdueReminders },
    };
  }, [ops, directory]);

  const formattedDate = useMemo(() => {
    const d = new Date(`${selectedDateKey}T12:00:00+07:00`);
    return new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(isNaN(d.getTime()) ? new Date() : d);
  }, [selectedDateKey]);

  const revenueDisplay = revLoading
    ? "..."
    : todayRevenue && todayRevenue.totalRevenue > 0
      ? `฿${new Intl.NumberFormat("th-TH").format(todayRevenue.totalRevenue)}`
      : "฿0";

  const receiptCount = revLoading ? "-" : todayRevenue?.receiptCount ?? 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title={`ภาพรวมคลินิก${clinic?.clinicName ? ` — ${clinic.clinicName}` : ""}`}
        subtitle={`${formattedDate} • ● เรียลไทม์ • ยินดีต้อนรับ ${user?.displayName || user?.email || ""}`}
        actions={
          <>
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedDateKey(bkkTodayKey)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedDateKey === bkkTodayKey
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                วันนี้
              </button>
              <button
                type="button"
                onClick={() => setSelectedDateKey(bkkYesterdayKey)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedDateKey === bkkYesterdayKey
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                เมื่อวาน
              </button>
              <input
                type="date"
                value={selectedDateKey}
                max={bkkTodayKey}
                onChange={(e) => {
                  if (e.target.value) setSelectedDateKey(e.target.value);
                }}
                aria-label="เลือกวันที่ดูภาพรวม"
                className="ml-1 px-2 py-1 text-xs font-semibold text-slate-700 bg-transparent outline-none cursor-pointer"
              />
            </div>
            <button
              onClick={openSearch}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <Search size={15} />
              ค้นหา
            </button>
            <Link
              href="/lost-found-admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <PawPrint size={16} className="text-rose-500" />
              <span>จัดการแจ้งหาย</span>
            </Link>
            <Link
              href="/pos"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <ShoppingCart size={16} className="text-blue-600" />
              <span>คิดเงิน POS</span>
            </Link>
            <Link
              href="/patients/register"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <UserPlus size={16} className="text-mint-600" />
              <span>ลงทะเบียนใหม่</span>
            </Link>
            <Link
              href="/opd/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
            >
              <Stethoscope size={16} />
              <span>สร้าง OPD ใหม่</span>
            </Link>
          </>
        }
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Urgent Action Alert Strip */}
        {!opsLoading && (agenda.alerts.dueCheckoutToday > 0 || agenda.alerts.overdueReminders > 0) && (
          <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-800">
              <AlertTriangle size={15} className="text-amber-600 shrink-0" />
              รายการต้องติดตามวันนี้:
            </span>
            {agenda.alerts.dueCheckoutToday > 0 && (
              <Link
                href="/hotel"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-orange-700 font-semibold border border-orange-200 hover:bg-orange-50 transition-colors"
              >
                <Home size={13} /> ครบกำหนดเช็คเอาท์ {agenda.alerts.dueCheckoutToday} ตัว
              </Link>
            )}
            {agenda.alerts.overdueReminders > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-red-700 font-semibold border border-red-200">
                <Bell size={13} /> วัคซีน/ปรสิตเกินกำหนด {agenda.alerts.overdueReminders} รายการ
              </span>
            )}
          </div>
        )}
        {/* KPI Metric Grid */}
        <section>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="ตรวจรักษาวันนี้ (OPD)"
              value={opsLoading ? "-" : ops?.counts.patientsToday ?? 0}
              subtitle="เคสที่บันทึกวันนี้"
              icon={Activity}
              colorScheme="blue"
              onClick={() => router.push("/opd")}
            />
            <StatCard
              title="นัดหมายวันนี้"
              value={opsLoading ? "-" : ops?.counts.appointmentsToday ?? 0}
              subtitle="คิวทั้งหมดของวันนี้"
              icon={Calendar}
              colorScheme="mint"
              onClick={() => router.push("/appointments")}
            />
            <StatCard
              title="วัคซีนวันนี้"
              value={opsLoading ? "-" : ops?.counts.vaccineToday ?? 0}
              subtitle="คลิกเพื่อบันทึกใหม่"
              icon={Syringe}
              colorScheme="blue"
              onClick={() => router.push("/vaccine/new")}
            />
            <StatCard
              title="กำจัดปรสิตวันนี้"
              value={opsLoading ? "-" : ops?.counts.parasiteToday ?? 0}
              subtitle="คลิกเพื่อบันทึกใหม่"
              icon={BugOff}
              colorScheme="mint"
              onClick={() => router.push("/parasite/new")}
            />
            <StatCard
              title="คิวอาบน้ำตัดขนวันนี้"
              value={opsLoading ? "-" : ops?.counts.grooming ?? 0}
              subtitle="เฉพาะคิววันนี้"
              icon={Scissors}
              colorScheme="purple"
              onClick={() => router.push("/grooming")}
            />
            <StatCard
              title="ฝากเลี้ยงแมว (เข้าพัก)"
              value={opsLoading ? "-" : ops?.counts.boarding ?? 0}
              subtitle={
                agenda.alerts.dueCheckoutToday > 0
                  ? `ครบกำหนดออกวันนี้ ${agenda.alerts.dueCheckoutToday} ตัว`
                  : "สถานะเช็คอินแล้ว"
              }
              icon={Home}
              colorScheme="orange"
              onClick={() => router.push("/hotel")}
            />
            <StatCard
              title="ผู้ป่วยใน (Admit)"
              value={opsLoading ? "-" : ops?.counts.admitted ?? 0}
              subtitle="กำลังรักษาอยู่"
              icon={HeartPulse}
              colorScheme="red"
              onClick={() => router.push("/admit")}
            />
            <StatCard
              title="ยอดขายวันนี้ (Loyverse)"
              value={revenueDisplay}
              subtitle={
                revLoading
                  ? "กำลังโหลดบิล..."
                  : `${receiptCount} บิลวันนี้${
                      todayRevenue?.diffPercent != null
                        ? ` (${todayRevenue.diffPercent >= 0 ? "+" : ""}${todayRevenue.diffPercent}% จากเมื่อวาน)`
                        : ""
                    }`
              }
              icon={DollarSign}
              colorScheme="mint"
              onClick={() => router.push("/sales")}
            />
          </div>
        </section>

        {/* Daily Revenue Breakdown & Comparison Strip (Loyverse) */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <Receipt size={16} className="text-mint-600" />
              <h2 className="text-sm font-bold text-slate-900">
                สรุปยอดขายวันนี้แยกช่องทางชำระเงิน (Loyverse)
              </h2>
            </div>
            <Link
              href="/sales"
              className="text-xs font-semibold text-mint-700 hover:text-mint-800 inline-flex items-center gap-1"
            >
              ดูบิลทั้งหมด ({receiptCount} บิล) <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Cash */}
            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <Banknote size={14} /> เงินสด (Cash)
              </div>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {revLoading
                  ? "..."
                  : `฿${new Intl.NumberFormat("th-TH").format(todayRevenue?.cashRevenue ?? 0)}`}
              </p>
              <p className="text-[11px] text-emerald-700/80 mt-0.5">
                {todayRevenue?.totalRevenue
                  ? `${Math.round(((todayRevenue.cashRevenue || 0) / todayRevenue.totalRevenue) * 100)}% ของยอดวันนี้`
                  : "ยอดเงินสดในเก๊ะ"}
              </p>
            </div>

            {/* Transfer / QR */}
            <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                <QrCode size={14} /> โอนเงิน / QR
              </div>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {revLoading
                  ? "..."
                  : `฿${new Intl.NumberFormat("th-TH").format(todayRevenue?.transferRevenue ?? 0)}`}
              </p>
              <p className="text-[11px] text-blue-700/80 mt-0.5">
                {todayRevenue?.totalRevenue
                  ? `${Math.round(((todayRevenue.transferRevenue || 0) / todayRevenue.totalRevenue) * 100)}% ของยอดวันนี้`
                  : "ยอดโอนเข้าบัญชี"}
                {todayRevenue?.otherRevenue ? ` • อื่นๆ ฿${todayRevenue.otherRevenue.toLocaleString()}` : ""}
              </p>
            </div>

            {/* Yesterday Comparison */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>เทียบกับเมื่อวาน</span>
                {todayRevenue?.diffPercent != null && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                      todayRevenue.diffPercent >= 0
                        ? "bg-mint-100 text-mint-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {todayRevenue.diffPercent >= 0 ? (
                      <TrendingUp size={11} />
                    ) : (
                      <TrendingDown size={11} />
                    )}
                    {todayRevenue.diffPercent >= 0 ? "+" : ""}
                    {todayRevenue.diffPercent}%
                  </span>
                )}
              </div>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {revLoading
                  ? "..."
                  : `฿${new Intl.NumberFormat("th-TH").format(todayRevenue?.yesterdayRevenue ?? 0)}`}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">ยอดขายรวมเมื่อวาน</p>
            </div>

            {/* 7-Day Average */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Clock size={14} className="text-indigo-500" /> เฉลี่ย 7 วันล่าสุด
              </div>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {revLoading
                  ? "..."
                  : `฿${new Intl.NumberFormat("th-TH").format(todayRevenue?.avg7DayRevenue ?? 0)}`}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">ยอดขายเฉลี่ยต่อวัน</p>
            </div>
          </div>
        </section>

        {/* Top Daily Operations Strip: Grooming Today & OPD Treatments Today */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Today's Grooming Queue */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Scissors size={16} className="text-purple-600" />
                <h2 className="text-sm font-bold text-slate-900">คิวอาบน้ำตัดขนวันนี้</h2>
                <span className="px-2 py-0.5 text-[11px] font-bold bg-purple-50 text-purple-700 rounded-full tabular-nums">
                  {agenda.groomings.length}
                </span>
              </div>
              <Link
                href="/grooming"
                className="text-xs font-semibold text-purple-700 hover:text-purple-800 inline-flex items-center gap-1"
              >
                จัดการคิว <ArrowUpRight size={14} />
              </Link>
            </div>

            {opsLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-12 rounded-xl bg-slate-50 animate-pulse" />
                ))}
              </div>
            ) : agenda.groomings.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {agenda.groomings.map((g: any) => {
                  const isDone = g.status === "เสร็จสิ้น" || g.status === "เสร็จแล้ว";
                  const isWorking = g.status === "กำลังอาบ" || g.status === "กำลังทำ";
                  const isBusy = updatingGroomId === g.id;

                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2.5 py-2.5 hover:bg-purple-50/30 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <Link
                        href={g.ownerId ? `/patients/${g.ownerId}` : "/grooming"}
                        className="flex items-center gap-2.5 min-w-0 flex-1"
                      >
                        <PetAvatar
                          imageUrl={g.petImageUrl}
                          name={g.petName}
                          species={g.petSpecies}
                          bgClass="bg-purple-50"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {g.petName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {g.ownerName} • {g.service}
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={g.status}
                          disabled={isBusy}
                          onChange={(e) => handleGroomingStatusChange(g.id, e.target.value)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border outline-none cursor-pointer disabled:opacity-50 ${
                            isDone
                              ? "bg-mint-50 text-mint-700 border-mint-200"
                              : isWorking
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-purple-50 text-purple-700 border-purple-200"
                          }`}
                        >
                          <option value="รอดำเนินการ">รอดำเนินการ</option>
                          <option value="กำลังทำ">กำลังทำ</option>
                          <option value="เสร็จแล้ว">เสร็จแล้ว</option>
                          {!["รอดำเนินการ", "กำลังทำ", "เสร็จแล้ว"].includes(g.status) && (
                            <option value={g.status}>{g.status}</option>
                          )}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                ไม่มีคิวอาบน้ำตัดขนในวันนี้
              </div>
            )}
          </div>

          {/* Today's OPD Treatments */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Stethoscope size={16} className="text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">การรักษาวันนี้ (OPD)</h2>
                <span className="px-2 py-0.5 text-[11px] font-bold bg-blue-50 text-blue-700 rounded-full tabular-nums">
                  {agenda.opdsToday.length}
                </span>
              </div>
              <Link
                href="/opd"
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
              >
                ทั้งหมด <ArrowUpRight size={14} />
              </Link>
            </div>

            {opsLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-12 rounded-xl bg-slate-50 animate-pulse" />
                ))}
              </div>
            ) : agenda.opdsToday.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {agenda.opdsToday.map((o: any) => (
                  <Link
                    key={o.id}
                    href={o.ownerId ? `/patients/${o.ownerId}` : "/opd"}
                    className="flex items-center justify-between gap-2.5 py-2.5 hover:bg-blue-50/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PetAvatar
                        imageUrl={o.petImageUrl}
                        name={o.petName}
                        species={o.petSpecies}
                        bgClass="bg-blue-50"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{o.petName}</p>
                          {o.isGs && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 rounded shrink-0">
                              GS
                            </span>
                          )}
                          {o.isBill && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded shrink-0">
                              บิล
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {o.ownerName} • {o.title} ({o.summary})
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg tabular-nums ${
                        o.isGs
                          ? "text-purple-700 bg-purple-50"
                          : o.isBill
                            ? "text-emerald-700 bg-emerald-50"
                            : "text-blue-700 bg-blue-50"
                      }`}
                    >
                      {o.time}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                ยังไม่มีบันทึกการรักษาในวันนี้
              </div>
            )}
          </div>
        </section>

        {/* Main 2-Column Enterprise Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 columns: 7-day trend + Demographics */}
          <div className="lg:col-span-7 space-y-5">
            {/* 7-Day Trend Chart */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">สถิติการให้บริการย้อนหลัง 7 วัน</h2>
                  <p className="text-xs text-slate-500 mt-0.5">เปรียบเทียบจำนวนเคส OPD, วัคซีน, ปรสิต และอาบน้ำตัดขน</p>
                </div>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-mint-700 hover:text-mint-800"
                >
                  รายงานเต็ม <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-3 mb-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" />OPD</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />วัคซีน</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />ปรสิต</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-500" />อาบน้ำตัดขน</span>
              </div>

              <div className="h-64 w-full">
                {opsLoading ? (
                  <div className="h-full w-full bg-slate-50 rounded-xl animate-pulse" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={ops?.chartData || []} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dashOpd" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="dashGroom" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 11 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 11 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                          fontSize: "12px",
                        }}
                      />
                      <Area type="monotone" dataKey="OPD" name="OPD" stroke="#3b82f6" strokeWidth={2} fill="url(#dashOpd)" />
                      <Area type="monotone" dataKey="Vaccine" name="วัคซีน" stroke="#10b981" strokeWidth={2} fillOpacity={0} />
                      <Area type="monotone" dataKey="Parasite" name="ปรสิต" stroke="#f59e0b" strokeWidth={2} fillOpacity={0} />
                      <Area type="monotone" dataKey="Grooming" name="อาบน้ำตัดขน" stroke="#8b5cf6" strokeWidth={2} fill="url(#dashGroom)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Pet Demographics Overview */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">ฐานข้อมูลสัตว์เลี้ยงในระบบ</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ลูกค้า {directory?.owners.length ?? "-"} ราย • สัตว์เลี้ยง {petStats.active} ตัว
                    {petStats.deceased > 0 ? ` (เสียชีวิตแล้ว ${petStats.deceased} ตัว)` : ""}
                  </p>
                </div>
                <Link
                  href="/patients"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-mint-700 hover:text-mint-800"
                >
                  ดูทะเบียนทั้งหมด <ArrowUpRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Dog size={14} className="text-blue-600" /> สุนัข / แมว
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {petStats.dogs} <span className="text-slate-300 font-normal">/</span> {petStats.cats}
                  </p>
                  <p className="text-[11px] text-slate-400">สุนัข / แมว (ตัว)</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Users size={14} className="text-indigo-600" /> เพศผู้ / เมีย
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {petStats.male} <span className="text-slate-300 font-normal">/</span> {petStats.female}
                  </p>
                  <p className="text-[11px] text-slate-400">ผู้ / เมีย (ตัว)</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Cat size={14} className="text-mint-600" /> ทำหมันแล้ว
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {petStats.sterilized}
                    <span className="text-xs font-medium text-slate-400 ml-1">
                      ({petStats.total ? Math.round((petStats.sterilized / petStats.total) * 100) : 0}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400">ยังไม่ทำ {petStats.notSterilized} ตัว</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock size={14} className="text-orange-500" /> อายุเฉลี่ย
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {petStats.avgAge} <span className="text-xs font-medium text-slate-500">ปี</span>
                  </p>
                  <p className="text-[11px] text-slate-400">จากข้อมูลวันเกิด</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 columns: Admit + Boarding + Appointments + Reminders */}
          <div className="lg:col-span-5 space-y-5">
            {/* Active Admits */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <HeartPulse size={16} className="text-red-500" />
                  <h2 className="text-sm font-bold text-slate-900">ผู้ป่วยใน (Admit)</h2>
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-red-50 text-red-600 rounded-full tabular-nums">
                    {agenda.admits.length}
                  </span>
                </div>
                <Link href="/admit" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
                  ทั้งหมด
                </Link>
              </div>

              {opsLoading ? (
                <div className="space-y-2.5">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
                  ))}
                </div>
              ) : agenda.admits.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {agenda.admits.slice(0, 5).map((ad: any) => (
                    <Link
                      key={ad.id}
                      href={ad.ownerId ? `/patients/${ad.ownerId}` : "/admit"}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PetAvatar
                          imageUrl={ad.petImageUrl}
                          name={ad.petName}
                          species={ad.petSpecies}
                          bgClass="bg-red-50"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-slate-900 truncate">{ad.petName}</p>
                            {ad.hasHotel && (
                              <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-orange-50 text-orange-700 rounded">
                                ฝากเลี้ยง
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {ad.ownerName} • {ad.reason}
                            {ad.medications ? ` • ${ad.medications}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="inline-block text-xs font-semibold text-red-700 bg-red-50 px-2.5 py-1 rounded-lg">
                          กรง {ad.room}
                        </span>
                        {ad.daysAdmitted > 0 && (
                          <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                            {ad.daysAdmitted} วัน
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                  ไม่มีผู้ป่วยในที่กำลังรักษา
                </div>
              )}
            </div>

            {/* Active Boarding / Cat Hotel */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Home size={16} className="text-orange-500" />
                  <h2 className="text-sm font-bold text-slate-900">ฝากเลี้ยง (เข้าพักอยู่)</h2>
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-orange-50 text-orange-700 rounded-full tabular-nums">
                    {agenda.boardings.length}
                  </span>
                </div>
                <Link href="/hotel" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
                  ทั้งหมด
                </Link>
              </div>

              {opsLoading ? (
                <div className="space-y-2.5">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
                  ))}
                </div>
              ) : agenda.boardings.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {agenda.boardings.slice(0, 6).map((b: any) => (
                    <Link
                      key={b.id}
                      href={`/hotel/${b.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PetAvatar
                          imageUrl={b.petImageUrl}
                          name={b.petName}
                          species={b.petSpecies}
                          bgClass="bg-orange-50"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-slate-900 truncate">{b.petName}</p>
                            {b.isAdmitLinked && (
                              <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-red-50 text-red-600 rounded">
                                Admit
                              </span>
                            )}
                            {(b.isDueToday || b.isOverdueOut) && (
                              <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded">
                                {b.isOverdueOut ? "เลยกำหนดออก" : "ออกวันนี้"}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {b.ownerName} • ห้อง {b.room} • เข้า {b.checkIn}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-orange-700 bg-orange-50 border border-orange-200/70 px-2.5 py-1 rounded-lg tabular-nums">
                        {b.daysStayed > 0 ? `ฝากมา ${b.daysStayed} วัน` : "-"}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                  ไม่มีสัตว์เลี้ยงฝากเลี้ยงในขณะนี้
                </div>
              )}
            </div>

            {/* Appointments Today */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-mint-600" />
                  <h2 className="text-sm font-bold text-slate-900">นัดหมายวันนี้</h2>
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-mint-50 text-mint-700 rounded-full tabular-nums">
                    {agenda.appointments.length}
                  </span>
                </div>
                <Link href="/appointments" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
                  ทั้งหมด
                </Link>
              </div>

              {opsLoading ? (
                <div className="space-y-2.5">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
                  ))}
                </div>
              ) : agenda.appointments.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {agenda.appointments.slice(0, 6).map((apt: any) => (
                    <Link
                      key={apt.id}
                      href={apt.ownerId ? `/patients/${apt.ownerId}` : "/appointments"}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PetAvatar
                          imageUrl={apt.petImageUrl}
                          name={apt.petName}
                          species={apt.petSpecies}
                          bgClass="bg-mint-50"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{apt.petName}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {apt.ownerName} • {apt.type}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-mint-700 bg-mint-50 px-2.5 py-1 rounded-lg tabular-nums">
                        {apt.time}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                  ไม่มีคิวนัดหมายในวันนี้
                </div>
              )}
            </div>

            {/* Due Reminders (Vaccine & Parasite within 14 days) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Bell size={16} className="text-amber-500" />
                  <h2 className="text-sm font-bold text-slate-900">ครบกำหนดวัคซีน / ปรสิต</h2>
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-amber-50 text-amber-700 rounded-full tabular-nums">
                    {agenda.reminders.length}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">14 วันข้างหน้า</span>
              </div>

              {opsLoading ? (
                <div className="space-y-2.5">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
                  ))}
                </div>
              ) : agenda.reminders.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {agenda.reminders.slice(0, 6).map((rem: any) => (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PetAvatar
                          imageUrl={rem.petImageUrl}
                          name={rem.petName}
                          species={rem.petSpecies}
                          bgClass="bg-amber-50"
                        />
                        <div className="min-w-0">
                          <Link
                            href={rem.ownerId ? `/patients/${rem.ownerId}` : "/patients"}
                            className="text-sm font-semibold text-slate-900 hover:text-mint-700 truncate block"
                          >
                            {rem.petName}{" "}
                            <span className="text-[11px] font-medium text-slate-400">
                              ({rem.ownerName})
                            </span>
                          </Link>
                          <p className="text-xs text-slate-500 truncate">
                            <span
                              className={`font-semibold ${
                                rem.kind === "วัคซีน" ? "text-amber-600" : "text-teal-600"
                              }`}
                            >
                              [{rem.kind}]
                            </span>{" "}
                            {rem.label} •{" "}
                            <span className={rem.isOverdue ? "text-red-600 font-semibold" : ""}>
                              {rem.dueDate}
                            </span>
                          </p>
                        </div>
                      </div>
                      {rem.ownerPhone && (
                        <a
                          href={`tel:${rem.ownerPhone}`}
                          title={`โทรหา ${rem.ownerName}`}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors"
                        >
                          <Phone size={12} /> โทร
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                  ไม่มีรายการครบกำหนดในช่วง 14 วันนี้
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Website & Lost-Found Traffic Analytics */}
        <WebTrafficWidget />
      </div>
    </div>
  );
}
