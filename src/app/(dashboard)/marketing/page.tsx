"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs } from "firebase/firestore";
import { subDays, format, startOfMonth, getDaysInMonth, getDate } from "date-fns";
import {
  TrendingUp,
  TrendingDown,
  Sparkles,
  AlertTriangle,
  Target,
  Users,
  Phone,
  ArrowUpRight,
  BarChart3,
  Lightbulb,
  CheckCircle2,
  Calendar,
  Copy,
  Check,
  Syringe,
  Scissors,
  HeartPulse,
  Percent,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const fetchMarketingRaw = async () => {
  const now = new Date();
  const sixtyDaysAgo = subDays(now, 60);
  const minIso = sixtyDaysAgo.toISOString().split(".")[0] + "Z";
  const maxIso = now.toISOString().split(".")[0] + "Z";

  const [
    receiptsRes,
    catalogRes,
    opdSnap,
    groomSnap,
    hotelSnap,
    vacSnap,
    paraSnap,
  ] = await Promise.all([
    fetch(`/api/loyverse/receipts?min=${minIso}&max=${maxIso}`).catch(() => null),
    fetch("/api/loyverse/catalog").catch(() => null),
    getDocs(collection(db, "opd_records")),
    getDocs(collection(db, "grooming_queues")),
    getDocs(collection(db, "hotel_bookings")),
    getDocs(collection(db, "vaccinations")),
    getDocs(collection(db, "parasite_preventions")),
  ]);

  const receiptsJson = receiptsRes && receiptsRes.ok ? await receiptsRes.json() : { receipts: [] };
  const catalogJson = catalogRes && catalogRes.ok ? await catalogRes.json() : { items: [] };

  return {
    receipts: receiptsJson.receipts || [],
    catalogItems: catalogJson.items || [],
    opd: opdSnap.docs.map((d) => d.data()),
    grooming: groomSnap.docs.map((d) => d.data()),
    hotel: hotelSnap.docs.map((d) => d.data()),
    vaccinations: vacSnap.docs.map((d) => d.data()),
    parasites: paraSnap.docs.map((d) => d.data()),
  };
};

interface Recommendation {
  id: string;
  priority: "high" | "medium" | "positive";
  title: string;
  detail: string;
  actionLabel?: string;
  actionHref?: string;
}

export default function MarketingAnalyticsPage() {
  const [outreachTab, setOutreachTab] = useState<"overdue" | "inactive" | "grooming">("overdue");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: raw, isLoading } = useQuery({
    queryKey: ["marketing-analytics-60d"],
    queryFn: fetchMarketingRaw,
    staleTime: 5 * 60 * 1000,
  });

  const insights = useMemo(() => {
    const now = new Date();
    const d30 = subDays(now, 30);
    const d60 = subDays(now, 60);
    const monthStart = startOfMonth(now);
    const daysInMonth = getDaysInMonth(now);
    const dayOfMonth = Math.max(1, getDate(now));

    const parseDate = (val?: string) => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    const splitPeriod = (items: any[], getDateStr: (x: any) => string | undefined) => {
      let current = 0;
      let previous = 0;
      for (const item of items) {
        const dt = parseDate(getDateStr(item));
        if (!dt) continue;
        if (dt >= d30 && dt <= now) current++;
        else if (dt >= d60 && dt < d30) previous++;
      }
      const changePct =
        previous > 0 ? Math.round(((current - previous) / previous) * 100) : current > 0 ? 100 : 0;
      return { current, previous, changePct };
    };

    // 1. Service Metrics (Current 30d vs Previous 30d)
    const opdStat = splitPeriod(raw?.opd || [], (x) => x.createdAt || x.date);
    const groomStat = splitPeriod(raw?.grooming || [], (x) => x.createdAt || x.bookingDate);
    const hotelStat = splitPeriod(raw?.hotel || [], (x) => x.createdAt || x.checkIn);
    const vacStat = splitPeriod(raw?.vaccinations || [], (x) => x.createdAt || x.date);
    const paraStat = splitPeriod(raw?.parasites || [], (x) => x.createdAt || x.date);
    const newPetsStat = splitPeriod(directory?.pets || [], (x) => x.createdAt);

    const serviceComparison = [
      { key: "opd", name: "ตรวจรักษา (OPD)", ...opdStat },
      { key: "grooming", name: "อาบน้ำตัดขน", ...groomStat },
      { key: "hotel", name: "ฝากเลี้ยงแมว", ...hotelStat },
      { key: "vaccine", name: "วัคซีน", ...vacStat },
      { key: "parasite", name: "กำจัดปรสิต", ...paraStat },
      { key: "newPets", name: "สัตว์ป่วยใหม่", ...newPetsStat },
    ];

    // 2. Loyverse Revenue & Category Comparison
    const itemCategoryMap = new Map<string, string>();
    for (const ci of raw?.catalogItems || []) {
      itemCategoryMap.set(ci.name, ci.category || "อื่นๆ");
      if (ci.variant_id) itemCategoryMap.set(ci.variant_id, ci.category || "อื่นๆ");
    }

    let revCurrent30 = 0;
    let revPrev30 = 0;
    let revThisMonth = 0;
    let ticketsCurrent30 = 0;
    let ticketsPrev30 = 0;
    let singleItemTickets30 = 0;
    let discount30 = 0;
    let weekdayRev = 0;
    const weekdayDates = new Set<string>();
    let weekendRev = 0;
    const weekendDates = new Set<string>();

    const categoryTotals: Record<string, { current: number; previous: number }> = {};

    for (const r of raw?.receipts || []) {
      if (r.receipt_type === "REFUND") continue;
      const dt = parseDate(r.receipt_date || r.created_at);
      if (!dt) continue;
      const money = Number(r.total_money) || 0;
      const disc = Number(r.total_discount) || 0;

      if (dt >= monthStart && dt <= now) {
        revThisMonth += money;
      }

      const isCurrent = dt >= d30 && dt <= now;
      const isPrev = dt >= d60 && dt < d30;

      if (isCurrent) {
        revCurrent30 += money;
        ticketsCurrent30++;
        discount30 += disc;
        if (Array.isArray(r.line_items) && r.line_items.length <= 1) {
          singleItemTickets30++;
        }
        const dayKey = format(dt, "yyyy-MM-dd");
        const dow = dt.getDay(); // 0=Sun, 6=Sat
        if (dow === 0 || dow === 6) {
          weekendRev += money;
          weekendDates.add(dayKey);
        } else {
          weekdayRev += money;
          weekdayDates.add(dayKey);
        }
      } else if (isPrev) {
        revPrev30 += money;
        ticketsPrev30++;
      }

      if ((isCurrent || isPrev) && Array.isArray(r.line_items)) {
        for (const li of r.line_items) {
          const cat =
            itemCategoryMap.get(li.variant_id) ||
            itemCategoryMap.get(li.item_name) ||
            "สินค้า/บริการทั่วไป";
          if (!categoryTotals[cat]) categoryTotals[cat] = { current: 0, previous: 0 };
          const amt = Number(li.total_money) || 0;
          if (isCurrent) categoryTotals[cat].current += amt;
          else categoryTotals[cat].previous += amt;
        }
      }
    }

    const revChangePct =
      revPrev30 > 0
        ? Math.round(((revCurrent30 - revPrev30) / revPrev30) * 100)
        : revCurrent30 > 0
          ? 100
          : 0;

    const avgTicketCurrent = ticketsCurrent30 > 0 ? revCurrent30 / ticketsCurrent30 : 0;
    const avgTicketPrev = ticketsPrev30 > 0 ? revPrev30 / ticketsPrev30 : 0;
    const avgTicketChangePct =
      avgTicketPrev > 0
        ? Math.round(((avgTicketCurrent - avgTicketPrev) / avgTicketPrev) * 100)
        : 0;

    // Forecast end-of-month revenue (Run-Rate) & Next 30 Days Forecast
    const dailyRunRateMonth = revThisMonth / dayOfMonth;
    const forecastMonthEnd = Math.round(dailyRunRateMonth * daysInMonth);
    const blendedGrowth = Math.max(-0.25, Math.min(0.35, revChangePct / 100));
    const forecastNext30Days = Math.round(revCurrent30 * (1 + blendedGrowth * 0.5));

    const categoryComparison = Object.entries(categoryTotals)
      .map(([name, v]) => {
        const changePct =
          v.previous > 0
            ? Math.round(((v.current - v.previous) / v.previous) * 100)
            : v.current > 0
              ? 100
              : 0;
        return { name, current: v.current, previous: v.previous, changePct };
      })
      .sort((a, b) => b.current + b.previous - (a.current + a.previous));

    const droppingCategories = categoryComparison
      .filter((c) => c.changePct < 0 && c.previous > 0)
      .sort((a, b) => a.changePct - b.changePct);

    const droppingServices = serviceComparison
      .filter((s) => s.changePct < 0 && s.previous > 0)
      .sort((a, b) => a.changePct - b.changePct);

    // 3. Inactive Owners to Win Back (> 60 days since last OPD/Grooming)
    const lastVisitByOwner = new Map<string, number>();
    const markVisit = (petId?: string, dateStr?: string) => {
      if (!petId || !directory) return;
      const pet = directory.petsMap.get(petId);
      if (!pet?.ownerId) return;
      const dt = parseDate(dateStr);
      if (!dt) return;
      const ts = dt.getTime();
      const prev = lastVisitByOwner.get(pet.ownerId) || 0;
      if (ts > prev) lastVisitByOwner.set(pet.ownerId, ts);
    };

    for (const r of raw?.opd || []) markVisit(r.petId, r.createdAt || r.date);
    for (const r of raw?.grooming || []) markVisit(r.petId, r.createdAt || r.bookingDate);
    for (const r of raw?.vaccinations || []) markVisit(r.petId, r.createdAt || r.date);

    const d60Ms = d60.getTime();
    const todayStr = format(now, "yyyy-MM-dd");

    // 3A. Overdue Vaccine / Parasite Pets (exclude deceased!)
    const latestVacByPet = new Map<string, any>();
    for (const v of raw?.vaccinations || []) {
      if (!v.petId || !v.nextAppointmentDate) continue;
      const prev = latestVacByPet.get(v.petId);
      if (!prev || String(v.date || "").localeCompare(String(prev.date || "")) >= 0) {
        latestVacByPet.set(v.petId, v);
      }
    }
    const latestParaByPet = new Map<string, any>();
    for (const p of raw?.parasites || []) {
      if (!p.petId || !p.nextAppointmentDate) continue;
      const prev = latestParaByPet.get(p.petId);
      if (!prev || String(p.date || "").localeCompare(String(prev.date || "")) >= 0) {
        latestParaByPet.set(p.petId, p);
      }
    }

    const overduePreventions: any[] = [];
    const checkOverdue = (petId: string, rec: any, kind: "วัคซีน" | "ปรสิต") => {
      if (!directory || !rec?.nextAppointmentDate) return;
      if (rec.nextAppointmentDate >= todayStr) return;
      const pet = directory.petsMap.get(petId);
      if (!pet || pet.status === "เสียชีวิตแล้ว") return;
      const owner = directory.ownersMap.get(pet.ownerId);
      if (!owner?.phone) return;
      const diffDays = Math.round(
        (now.getTime() - new Date(rec.nextAppointmentDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diffDays <= 0 || diffDays > 730) return;
      overduePreventions.push({
        uid: `${kind}-${petId}`,
        kind,
        petId,
        petName: pet.name,
        petSpecies: pet.species || "แมว",
        ownerId: owner.id,
        ownerName: owner.name,
        phone: owner.phone,
        dueDate: rec.nextAppointmentDate,
        overdueDays: diffDays,
        label: rec.vaccineName || rec.preventionName || kind,
      });
    };

    latestVacByPet.forEach((rec, petId) => checkOverdue(petId, rec, "วัคซีน"));
    latestParaByPet.forEach((rec, petId) => checkOverdue(petId, rec, "ปรสิต"));
    overduePreventions.sort((a, b) => a.overdueDays - b.overdueDays);

    // 3B. Frequent Grooming Owners (Top upsell targets for Wellness & Parasite)
    const groomCountByOwner = new Map<string, { count: number; lastTs: number; pets: Set<string> }>();
    for (const g of raw?.grooming || []) {
      if (!g.petId || !directory) continue;
      const pet = directory.petsMap.get(g.petId);
      if (!pet?.ownerId || pet.status === "เสียชีวิตแล้ว") continue;
      const dt = parseDate(g.createdAt || g.bookingDate);
      const ts = dt ? dt.getTime() : 0;
      const entry = groomCountByOwner.get(pet.ownerId) || { count: 0, lastTs: 0, pets: new Set() };
      entry.count++;
      if (ts > entry.lastTs) entry.lastTs = ts;
      entry.pets.add(pet.name);
      groomCountByOwner.set(pet.ownerId, entry);
    }

    const groomingRegulars = Array.from(groomCountByOwner.entries())
      .map(([ownerId, info]) => {
        const owner = directory?.ownersMap.get(ownerId);
        return {
          id: ownerId,
          name: owner?.name || "ไม่ระบุ",
          phone: owner?.phone || "",
          count: info.count,
          petNames: Array.from(info.pets).join(", "),
          lastLabel: info.lastTs ? format(new Date(info.lastTs), "dd/MM/yyyy") : "-",
        };
      })
      .filter((o) => o.phone)
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    const inactiveOwners = (directory?.owners || [])
      .map((o) => {
        const lastTs = lastVisitByOwner.get(o.id) || (o.createdAt ? new Date(o.createdAt).getTime() : 0);
        const pets = directory?.petsByOwner.get(o.id) || [];
        return {
          id: o.id,
          name: o.name,
          phone: o.phone || "",
          petNames: pets.map((p) => p.name).join(", ") || "-",
          lastVisitMs: lastTs,
          lastVisitLabel: lastTs ? format(new Date(lastTs), "dd/MM/yyyy") : "ยังไม่มีประวัติ",
        };
      })
      .filter((o) => o.lastVisitMs > 0 && o.lastVisitMs < d60Ms && o.phone)
      .sort((a, b) => b.lastVisitMs - a.lastVisitMs)
      .slice(0, 15);

    const singleItemPct =
      ticketsCurrent30 > 0 ? Math.round((singleItemTickets30 / ticketsCurrent30) * 100) : 0;
    const avgWeekdayRev =
      weekdayDates.size > 0 ? Math.round(weekdayRev / weekdayDates.size) : 0;
    const avgWeekendRev =
      weekendDates.size > 0 ? Math.round(weekendRev / weekendDates.size) : 0;
    const discountPct =
      revCurrent30 + discount30 > 0
        ? ((discount30 / (revCurrent30 + discount30)) * 100).toFixed(1)
        : "0.0";

    // 4. Actionable Recommendations Engine
    const recommendations: Recommendation[] = [];

    if (droppingCategories.length > 0) {
      const worst = droppingCategories[0];
      recommendations.push({
        id: "drop-cat",
        priority: "high",
        title: `หมวด "${worst.name}" ยอดขายลดลง ${Math.abs(worst.changePct)}%`,
        detail: `ยอด 30 วันล่าสุดอยู่ที่ ฿${worst.current.toLocaleString()} (ลดลงจาก ฿${worst.previous.toLocaleString()}) แนะนำจัดโปรโมชั่นจับคู่สินค้าในหมวดนี้ หรือให้พนักงานแนะนำเพิ่มที่หน้าเคาน์เตอร์ POS`,
        actionLabel: "เปิดหน้า POS",
        actionHref: "/pos",
      });
    }

    if (groomStat.changePct < -10) {
      recommendations.push({
        id: "drop-groom",
        priority: "high",
        title: `คิวอาบน้ำตัดขนลดลง ${Math.abs(groomStat.changePct)}%`,
        detail: `30 วันล่าสุดมี ${groomStat.current} คิว (ก่อนหน้า ${groomStat.previous} คิว) แนะนำส่งข้อความ LINE โปรโมชั่นอาบน้ำวันธรรมดา หรือแถมตัดเล็บ/เช็ดหูเพื่อดึงลูกค้าเก่ากลับมา`,
        actionLabel: "ดูคิวอาบน้ำ",
        actionHref: "/grooming",
      });
    }

    if (vacStat.changePct < 0 || paraStat.changePct < 0) {
      recommendations.push({
        id: "drop-prevent",
        priority: "medium",
        title: "บริการป้องกัน (วัคซีน / กำจัดปรสิต) ชะลอตัว",
        detail: `วัคซีน (${vacStat.changePct >= 0 ? "+" : ""}${vacStat.changePct}%) • ปรสิต (${paraStat.changePct >= 0 ? "+" : ""}${paraStat.changePct}%) แนะนำใช้กล่อง "ครบกำหนดวัคซีน/ปรสิต" บนหน้า Dashboard โทรตามลูกค้าที่ครบกำหนดฉีดซ้ำ`,
        actionLabel: "ดูรายชื่อแจ้งเตือน",
        actionHref: "/dashboard",
      });
    }

    if (avgTicketChangePct < -5) {
      recommendations.push({
        id: "drop-ticket",
        priority: "medium",
        title: `ยอดซื้อเฉลี่ยต่อบิลลดลง ${Math.abs(avgTicketChangePct)}%`,
        detail: `ยอดเฉลี่ย/บิลตอนนี้อยู่ที่ ฿${Math.round(avgTicketCurrent).toLocaleString()} แนะนำจัดแพ็กเกจ Add-on เช่น ตรวจเลือดพื้นฐานคู่กับวัคซีนประจำปี หรือหยดยาเห็บหมัดหลังอาบน้ำ`,
      });
    }

    const totalCatOwners = (directory?.pets || []).filter((p) => p.species === "แมว").length;
    if (hotelStat.current <= 3 && totalCatOwners > 10) {
      recommendations.push({
        id: "hotel-upsell",
        priority: "medium",
        title: `โอกาสเพิ่มยอดฝากเลี้ยงแมว (มีฐานน้องแมวในระบบ ${totalCatOwners} ตัว)`,
        detail: `30 วันล่าสุดมีการเข้าพัก ${hotelStat.current} ครั้ง แนะนำทำแพ็กเกจฝากเลี้ยงช่วงวันหยุดยาว/เสาร์-อาทิตย์ ส่งให้กลุ่มเจ้าของแมวในระบบ`,
        actionLabel: "ดูฝากเลี้ยงแมว",
        actionHref: "/hotel",
      });
    }

    if (inactiveOwners.length > 0) {
      recommendations.push({
        id: "winback",
        priority: "medium",
        title: `พบลูกค้าเก่าที่ห่างหายเกิน 60 วัน จำนวน ${inactiveOwners.length}+ ราย`,
        detail: "โทรทักทายสอบถามอาการน้องๆ หรือแจ้งโปรโมชั่นตรวจสุขภาพ/อาบน้ำประจำเดือน จะช่วยเพิ่มอัตราการกลับมาใช้บริการซ้ำได้ทันที",
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        id: "all-good",
        priority: "positive",
        title: "ภาพรวมยอดขายและบริการอยู่ในเกณฑ์ดี",
        detail: "ไม่มีหมวดสินค้าหรือบริการที่ลดลงอย่างมีนัยสำคัญ แนะนำรักษาความต่อเนื่องด้วยการติดตามนัดวัคซีนและเก็บข้อมูลบิลผูกกับประวัติสัตว์อย่างสม่ำเสมอ",
      });
    }

    return {
      revCurrent30,
      revPrev30,
      revChangePct,
      revThisMonth,
      forecastMonthEnd,
      forecastNext30Days,
      avgTicketCurrent,
      avgTicketChangePct,
      dayOfMonth,
      daysInMonth,
      serviceComparison,
      categoryComparison,
      droppingCategories,
      droppingServices,
      inactiveOwners,
      overduePreventions: overduePreventions.slice(0, 20),
      totalOverduePreventions: overduePreventions.length,
      groomingRegulars,
      singleItemPct,
      singleItemTickets30,
      ticketsCurrent30,
      avgWeekdayRev,
      avgWeekendRev,
      discount30,
      discountPct,
      recommendations,
    };
  }, [raw, directory]);

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="วิเคราะห์การตลาด & พยากรณ์ยอดขาย"
        subtitle="เปรียบเทียบผลงาน 30 วันล่าสุด vs 30 วันก่อนหน้า พยากรณ์รายได้ และข้อแนะนำเพิ่มยอดขาย"
        actions={
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
          >
            <BarChart3 size={15} />
            <span>ดูรายงานบัญชีเต็ม</span>
          </Link>
        }
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Top Forecast & Growth KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="พยากรณ์ยอดสิ้นเดือนนี้"
            value={isLoading ? "..." : `฿${insights.forecastMonthEnd.toLocaleString()}`}
            subtitle={`ทำได้แล้ว ฿${insights.revThisMonth.toLocaleString()} (${insights.dayOfMonth}/${insights.daysInMonth} วัน)`}
            icon={Target}
            colorScheme="mint"
          />
          <StatCard
            title="พยากรณ์ 30 วันข้างหน้า"
            value={isLoading ? "..." : `฿${insights.forecastNext30Days.toLocaleString()}`}
            subtitle="คำนวณจากฐานยอดขายและแนวโน้มล่าสุด"
            icon={Sparkles}
            colorScheme="purple"
          />
          <StatCard
            title="ยอดขาย 30 วันล่าสุด"
            value={isLoading ? "..." : `฿${insights.revCurrent30.toLocaleString()}`}
            subtitle={`${insights.revChangePct >= 0 ? "+" : ""}${insights.revChangePct}% เทียบ 30 วันก่อน (฿${insights.revPrev30.toLocaleString()})`}
            icon={insights.revChangePct >= 0 ? TrendingUp : TrendingDown}
            colorScheme={insights.revChangePct >= 0 ? "blue" : "red"}
          />
          <StatCard
            title="จุดที่ยอดตก (ต้องโฟกัส)"
            value={
              isLoading
                ? "-"
                : `${insights.droppingCategories.length + insights.droppingServices.length} รายการ`
            }
            subtitle={`หมวดสินค้า ${insights.droppingCategories.length} • บริการ ${insights.droppingServices.length}`}
            icon={AlertTriangle}
            colorScheme={
              insights.droppingCategories.length + insights.droppingServices.length > 0
                ? "orange"
                : "mint"
            }
          />
        </div>

        {/* Row 1: Actionable Recommendations (5 cols) + Service Comparison Chart (7 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Actionable Recommendations */}
          <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Lightbulb size={17} className="text-amber-500" />
                ข้อแนะนำการตลาดอัตโนมัติ
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">
                วิเคราะห์จากข้อมูลจริง
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-20 rounded-xl bg-slate-50 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {insights.recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className={`p-3.5 rounded-xl border space-y-1.5 ${
                      rec.priority === "high"
                        ? "bg-red-50/60 border-red-200/80"
                        : rec.priority === "medium"
                          ? "bg-amber-50/60 border-amber-200/80"
                          : "bg-mint-50/60 border-mint-200/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        {rec.priority === "positive" ? (
                          <CheckCircle2 size={14} className="text-mint-600 shrink-0" />
                        ) : (
                          <AlertTriangle
                            size={14}
                            className={
                              rec.priority === "high"
                                ? "text-red-500 shrink-0"
                                : "text-amber-500 shrink-0"
                            }
                          />
                        )}
                        <span>{rec.title}</span>
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{rec.detail}</p>
                    {rec.actionHref && rec.actionLabel && (
                      <Link
                        href={rec.actionHref}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-mint-700 pt-1"
                      >
                        {rec.actionLabel} <ArrowUpRight size={13} />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Service Volume Comparison Chart */}
          <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar size={16} className="text-blue-600" />
                  เปรียบเทียบจำนวนเคสแต่ละบริการ (30 วันล่าสุด vs 30 วันก่อน)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  ดูทันทีว่าบริการแผนกไหนกำลังเติบโตหรือเริ่มชะลอตัว
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              {isLoading ? (
                <div className="h-full w-full bg-slate-50 rounded-xl animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={insights.serviceComparison}
                    margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#475569" }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="previous" name="30 วันก่อนหน้า" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="current" name="30 วันล่าสุด" fill="#16a34a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Service % Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
              {insights.serviceComparison.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <span className="font-semibold text-slate-700 truncate">{s.name}</span>
                  <span
                    className={`font-bold tabular-nums shrink-0 px-1.5 py-0.5 rounded ${
                      s.changePct > 0
                        ? "bg-mint-100 text-mint-700"
                        : s.changePct < 0
                          ? "bg-red-100 text-red-700"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {s.changePct > 0 ? `+${s.changePct}%` : `${s.changePct}%`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Loyverse Category Performance (7 cols) + Win-back Inactive Customers (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Category Performance Table */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                วิเคราะห์ยอดขายรายหมวดสินค้า (Loyverse)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                เปรียบเทียบยอดขาย 30 วันล่าสุด เทียบกับ 30 วันก่อนหน้า
              </p>
            </div>

            {isLoading ? (
              <div className="p-4 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-12 bg-slate-50 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : insights.categoryComparison.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-5">หมวดสินค้า / บริการ</th>
                      <th className="py-3 px-4 text-right">30 วันก่อน</th>
                      <th className="py-3 px-4 text-right">30 วันล่าสุด</th>
                      <th className="py-3 px-5 text-right">แนวโน้ม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {insights.categoryComparison.map((cat) => (
                      <tr key={cat.name} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 font-semibold text-slate-900">{cat.name}</td>
                        <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                          ฿{cat.previous.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                          ฿{cat.current.toLocaleString()}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                              cat.changePct > 0
                                ? "bg-mint-50 text-mint-700"
                                : cat.changePct < 0
                                  ? "bg-red-50 text-red-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {cat.changePct > 0 ? (
                              <TrendingUp size={12} />
                            ) : cat.changePct < 0 ? (
                              <TrendingDown size={12} />
                            ) : null}
                            {cat.changePct > 0 ? `+${cat.changePct}%` : `${cat.changePct}%`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                ยังไม่มีข้อมูลบิล Loyverse ในช่วง 60 วันที่ผ่านมา
              </div>
            )}
          </div>

          {/* Segmented Win-Back & Outreach Center */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users size={16} className="text-purple-600" />
                  ศูนย์ดึงลูกค้ากลับ & ติดตามนัด
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  คัดลอกข้อความทัก LINE / SMS หรือกดโทรหาเจ้าของได้ทันที
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setOutreachTab("overdue")}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
                    outreachTab === "overdue"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  ขาดนัด ({insights.totalOverduePreventions})
                </button>
                <button
                  onClick={() => setOutreachTab("inactive")}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
                    outreachTab === "inactive"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  ห่างหาย ({insights.inactiveOwners.length})
                </button>
                <button
                  onClick={() => setOutreachTab("grooming")}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
                    outreachTab === "grooming"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  อาบน้ำประจำ ({insights.groomingRegulars.length})
                </button>
              </div>
            </div>

            <div className="p-4 divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {outreachTab === "overdue" ? (
                insights.overduePreventions.length > 0 ? (
                  insights.overduePreventions.map((item) => {
                    const msg = `สวัสดีค่ะคุณ${item.ownerName} จากคลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม น้อง${item.petName} ครบกำหนด${item.kind} (${item.label}) แล้วค่ะ (เลยกำหนด ${item.overdueDays} วัน) สามารถเช็กสมุดวัคซีนออนไลน์ได้ที่ https://smilepet.site/portal หรือโทรนัดคิว 092-620-9566 ได้เลยนะคะ`;
                    return (
                      <div key={item.uid} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/patients/${item.ownerId}`}
                            className="text-sm font-semibold text-slate-900 hover:text-mint-700 truncate block"
                          >
                            {item.petName}{" "}
                            <span className="text-[11px] font-normal text-slate-500">
                              ({item.ownerName})
                            </span>
                          </Link>
                          <p className="text-xs text-slate-500 truncate">
                            <span
                              className={`font-semibold ${
                                item.kind === "วัคซีน" ? "text-amber-600" : "text-teal-600"
                              }`}
                            >
                              [{item.kind}]
                            </span>{" "}
                            {item.label} •{" "}
                            <span className="text-red-600 font-semibold">
                              ขาด {item.overdueDays} วัน
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(item.uid, msg)}
                            title="คัดลอกข้อความทัก LINE"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors"
                          >
                            {copiedId === item.uid ? (
                              <>
                                <Check size={12} /> คัดลอกแล้ว
                              </>
                            ) : (
                              <>
                                <Copy size={12} /> ทัก
                              </>
                            )}
                          </button>
                          <a
                            href={`tel:${item.phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={12} /> โทร
                          </a>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    ไม่มีรายการขาดนัดวัคซีน/ปรสิตในระบบ
                  </div>
                )
              ) : outreachTab === "inactive" ? (
                insights.inactiveOwners.length > 0 ? (
                  insights.inactiveOwners.map((owner) => {
                    const msg = `สวัสดีค่ะคุณ${owner.name} จากคลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม คิดถึงน้อง${owner.petNames} เลยค่ะ ตอนนี้คลินิกมีโปรแกรมตรวจสุขภาพ Pet Wellness (ป้องกันดีกว่ารักษา) เริ่มต้น 990.- สนใจพาน้องมาตรวจหรืออาบน้ำทักนัดได้เลยนะคะ โทร 092-620-9566`;
                    return (
                      <div key={owner.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/patients/${owner.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-mint-700 truncate block"
                          >
                            {owner.name}
                          </Link>
                          <p className="text-xs text-slate-500 truncate">
                            น้อง: {owner.petNames} • ล่าสุด {owner.lastVisitLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(owner.id, msg)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors"
                          >
                            {copiedId === owner.id ? (
                              <>
                                <Check size={12} /> คัดลอกแล้ว
                              </>
                            ) : (
                              <>
                                <Copy size={12} /> ทัก
                              </>
                            )}
                          </button>
                          <a
                            href={`tel:${owner.phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={12} /> โทร
                          </a>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    ไม่พบลูกค้าที่ห่างหายเกิน 60 วันในระบบ
                  </div>
                )
              ) : insights.groomingRegulars.length > 0 ? (
                insights.groomingRegulars.map((owner) => {
                  const msg = `สวัสดีค่ะคุณ${owner.name} จากคลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม ขอบคุณที่พาน้อง${owner.petNames} มาอาบน้ำกับเราประจำนะคะ รอบหน้าสามารถเพิ่มตรวจสุขภาพประจำปี Pet Wellness หรือหยดป้องกันเห็บหมัดพร้อมอาบน้ำได้เลยนะคะ โทร 092-620-9566`;
                  return (
                    <div key={owner.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/patients/${owner.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-mint-700 truncate block"
                        >
                          {owner.name}{" "}
                          <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">
                            {owner.count} ครั้ง
                          </span>
                        </Link>
                        <p className="text-xs text-slate-500 truncate">
                          น้อง: {owner.petNames} • ล่าสุด {owner.lastLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(`g-${owner.id}`, msg)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors"
                        >
                          {copiedId === `g-${owner.id}` ? (
                            <>
                              <Check size={12} /> คัดลอกแล้ว
                            </>
                          ) : (
                            <>
                              <Copy size={12} /> ชวนตรวจ
                            </>
                          )}
                        </button>
                        <a
                          href={`tel:${owner.phone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                        >
                          <Phone size={12} /> โทร
                        </a>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  ยังไม่มีข้อมูลลูกค้าอาบน้ำประจำ
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Revenue Leak Diagnostics + Pet Wellness Campaign Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700">
                <Scissors size={15} /> บิลรายการเดียว (Cross-sell)
              </span>
              <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                {insights.singleItemPct}%
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {insights.singleItemTickets30} จาก {insights.ticketsCurrent30} บิลใน 30 วันล่าสุดมีแค่ 1 รายการ —
              แนะนำให้พนักงานเสนอพ่วงหยดปรสิต/ตรวจเลือดตอนคิดเงิน
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
                <Calendar size={15} /> เฉลี่ยวันธรรมดา vs เสาร์–อาทิตย์
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 tabular-nums">
              จ.–ศ. ฿{insights.avgWeekdayRev.toLocaleString()}/วัน{" "}
              <span className="text-slate-300 font-normal">vs</span> ส.–อา. ฿
              {insights.avgWeekendRev.toLocaleString()}/วัน
            </p>
            <p className="text-xs text-slate-500">
              หากวันธรรมดายังว่าง แนะนำจัดโปรอาบน้ำหรือตรวจสุขภาพวันธรรมดาเพื่อกระจายคิว
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                <Percent size={15} /> ส่วนลดรวม 30 วันล่าสุด
              </span>
              <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                ฿{insights.discount30.toLocaleString()} ({insights.discountPct}%)
              </span>
            </div>
            <p className="text-xs text-slate-500">
              ติดตามยอดส่วนลดในหมวดฝากเลี้ยงและค่ารักษาเพื่อป้องกันกำไรรั่วไหล
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
