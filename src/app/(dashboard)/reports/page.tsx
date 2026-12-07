"use client";

import { useState, useMemo } from "react";
import {
  FileText,
  Activity,
  CreditCard,
  TrendingUp,
  Users,
  DollarSign,
  Download,
  Award,
  Calendar,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs } from "firebase/firestore";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  isAfter,
  isBefore,
  isEqual,
  differenceInCalendarDays,
  format,
} from "date-fns";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const COLORS = ["#16a34a", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6"];
const THAI_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const fetchLoyverseEmployees = async () => {
  try {
    const res = await fetch("/api/loyverse/employees");
    if (!res.ok) return [];
    const data = await res.json();
    return data.employees || [];
  } catch {
    return [];
  }
};

const getIntervalForPeriod = (period: string, customStart: string, customEnd: string) => {
  const now = new Date();
  let startDate = new Date(0);
  let endDate = now;

  if (period === "วันนี้") {
    startDate = startOfDay(now);
    endDate = endOfDay(now);
  } else if (period === "สัปดาห์นี้") {
    startDate = startOfWeek(now, { weekStartsOn: 1 });
    endDate = endOfWeek(now, { weekStartsOn: 1 });
  } else if (period === "เดือนนี้") {
    startDate = startOfMonth(now);
    endDate = endOfMonth(now);
  } else if (period === "รายปี") {
    startDate = startOfYear(now);
    endDate = endOfYear(now);
  } else if (period === "กำหนดเอง") {
    const parsedStart = customStart ? startOfDay(new Date(customStart)) : startOfMonth(now);
    const parsedEnd = customEnd ? endOfDay(new Date(customEnd)) : endOfDay(now);
    startDate = isNaN(parsedStart.getTime()) ? startOfMonth(now) : parsedStart;
    endDate = isNaN(parsedEnd.getTime()) ? endOfDay(now) : parsedEnd;
  } else {
    // ทั้งหมด
    startDate = new Date("2020-01-01T00:00:00Z");
    endDate = endOfDay(now);
  }

  return { startDate, endDate };
};

const fetchLoyverseRevenue = async (period: string, customStart: string, customEnd: string) => {
  const { startDate, endDate } = getIntervalForPeriod(period, customStart, customEnd);
  const min = startDate.toISOString().split(".")[0] + "Z";
  const max = endDate.toISOString().split(".")[0] + "Z";

  try {
    const res = await fetch(`/api/loyverse/receipts?min=${min}&max=${max}`);
    if (!res.ok) return { totalRevenue: 0, receipts: [] };
    return await res.json();
  } catch {
    return { totalRevenue: 0, receipts: [] };
  }
};

const fetchServiceCases = async () => {
  const [opdSnap, groomSnap, hotelSnap] = await Promise.all([
    getDocs(collection(db, "opd_records")),
    getDocs(collection(db, "grooming_queues")),
    getDocs(collection(db, "hotel_bookings")),
  ]);

  return {
    opd: opdSnap.docs.map((d) => d.data()),
    grooming: groomSnap.docs.map((d) => d.data()),
    hotel: hotelSnap.docs.map((d) => d.data()),
  };
};

export default function ReportsPage() {
  const todayIso = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const monthStartIso = useMemo(() => format(startOfMonth(new Date()), "yyyy-MM-dd"), []);

  const [reportPeriod, setReportPeriod] = useState("เดือนนี้");
  const [customStart, setCustomStart] = useState(monthStartIso);
  const [customEnd, setCustomEnd] = useState(todayIso);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: serviceData, isLoading } = useQuery({
    queryKey: ["reportServiceCases"],
    queryFn: fetchServiceCases,
  });

  const { data: employeesData } = useQuery({
    queryKey: ["loyverseEmployees"],
    queryFn: fetchLoyverseEmployees,
    staleTime: 10 * 60 * 1000,
  });

  const queryCustomStart = reportPeriod === "กำหนดเอง" ? customStart : "";
  const queryCustomEnd = reportPeriod === "กำหนดเอง" ? customEnd : "";

  const { data: revenueData, isLoading: revLoading } = useQuery({
    queryKey: ["loyverseRevenue", reportPeriod, queryCustomStart, queryCustomEnd],
    queryFn: () => fetchLoyverseRevenue(reportPeriod, customStart, customEnd),
  });

  const periodLabel =
    reportPeriod === "กำหนดเอง"
      ? `${customStart} ถึง ${customEnd}`
      : reportPeriod === "รายปี"
        ? `ปี ${new Date().getFullYear() + 543}`
        : reportPeriod;

  const analytics = useMemo(() => {
    const now = new Date();
    const { startDate, endDate } = getIntervalForPeriod(reportPeriod, customStart, customEnd);
    const spanDays = Math.max(1, differenceInCalendarDays(endDate, startDate) + 1);

    const isWithinPeriod = (dateStr?: string) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return false;
      if (reportPeriod === "ทั้งหมด") return true;
      return (
        (isAfter(d, startDate) || isEqual(d, startDate)) &&
        (isBefore(d, endDate) || isEqual(d, endDate))
      );
    };

    const opdAmount = serviceData?.opd.filter((d) => isWithinPeriod(d.createdAt || d.date)).length || 0;
    const groomingAmount = serviceData?.grooming.filter((d) => isWithinPeriod(d.createdAt || d.bookingDate)).length || 0;
    const hotelAmount = serviceData?.hotel.filter((d) => isWithinPeriod(d.createdAt || d.checkIn)).length || 0;
    const totalCases = opdAmount + groomingAmount + hotelAmount;

    const pets = directory?.pets || [];
    const newPets = pets.filter((d) => isWithinPeriod(d.createdAt));
    const newPetsCount = newPets.length;
    const dogsCount = newPets.filter((d) => d.species === "สุนัข").length;
    const catsCount = newPets.filter((d) => d.species === "แมว").length;
    const otherCount = newPetsCount - dogsCount - catsCount;

    const totalRevenue = revenueData?.totalRevenue || 0;
    const filteredReceipts = revenueData?.receipts || [];
    const totalTickets = filteredReceipts.length;
    const avgTicket = totalTickets > 0 ? totalRevenue / totalTickets : 0;

    const paymentMethods: Record<string, number> = {};
    const staffSales: Record<string, number> = {};
    const trendTrends: Record<string, number> = {};
    const itemCounts: Record<string, { qty: number; revenue: number }> = {};

    const useDailyCustom = reportPeriod === "กำหนดเอง" && spanDays <= 35;

    if (reportPeriod === "วันนี้") {
      for (let i = 8; i <= 21; i++) trendTrends[`${i.toString().padStart(2, "0")}:00`] = 0;
    } else if (reportPeriod === "สัปดาห์นี้") {
      ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."].forEach((d) => (trendTrends[d] = 0));
    } else if (reportPeriod === "เดือนนี้") {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) trendTrends[i.toString()] = 0;
    } else if (useDailyCustom) {
      for (let i = 0; i < spanDays; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        trendTrends[format(d, "dd/MM")] = 0;
      }
    } else {
      THAI_MONTHS.forEach((m) => (trendTrends[m] = 0));
    }

    const empMap = new Map<string, string>();
    (employeesData || []).forEach((e: any) => empMap.set(e.id, e.name));

    filteredReceipts.forEach((r: any) => {
      if (Array.isArray(r.payments)) {
        r.payments.forEach((p: any) => {
          const name = p.name || "อื่นๆ";
          paymentMethods[name] = (paymentMethods[name] || 0) + (p.money_amount || 0);
        });
      }

      if (r.employee_id) {
        staffSales[r.employee_id] = (staffSales[r.employee_id] || 0) + (r.total_money || 0);
      }

      if (r.created_at) {
        const date = new Date(r.created_at);
        let key = "";
        if (reportPeriod === "วันนี้") {
          key = date.getHours().toString().padStart(2, "0") + ":00";
        } else if (reportPeriod === "สัปดาห์นี้") {
          const dNames = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
          key = dNames[date.getDay()];
        } else if (reportPeriod === "เดือนนี้") {
          key = date.getDate().toString();
        } else if (useDailyCustom) {
          key = format(date, "dd/MM");
        } else {
          key = THAI_MONTHS[date.getMonth()];
        }
        trendTrends[key] = (trendTrends[key] || 0) + (r.total_money || 0);
      }

      if (Array.isArray(r.line_items)) {
        r.line_items.forEach((item: any) => {
          const name = item.item_name || "ไม่ระบุ";
          if (!itemCounts[name]) itemCounts[name] = { qty: 0, revenue: 0 };
          itemCounts[name].qty += item.quantity || 1;
          itemCounts[name].revenue += item.total_money || 0;
        });
      }
    });

    const totalPaymentVal = Object.values(paymentMethods).reduce((a, b) => a + b, 0);

    return {
      totalRevenue,
      totalTickets,
      avgTicket,
      totalCases,
      newPetsCount,
      dogsCount,
      catsCount,
      otherCount,
      casesData: [
        { label: "OPD (ตรวจรักษา)", amount: opdAmount, color: "bg-blue-500", percent: totalCases ? (opdAmount / totalCases) * 100 : 0 },
        { label: "Grooming (อาบน้ำตัดขน)", amount: groomingAmount, color: "bg-purple-500", percent: totalCases ? (groomingAmount / totalCases) * 100 : 0 },
        { label: "Cat Hotel (โรงแรมแมว)", amount: hotelAmount, color: "bg-orange-500", percent: totalCases ? (hotelAmount / totalCases) * 100 : 0 },
      ],
      paymentData: Object.entries(paymentMethods)
        .map(([name, value]) => ({
          name,
          value,
          percent: totalPaymentVal > 0 ? Math.round((value / totalPaymentVal) * 100) : 0,
        }))
        .sort((a, b) => b.value - a.value),
      staffData: Object.entries(staffSales)
        .map(([id, sales]) => ({ name: empMap.get(id) || "พนักงาน", sales }))
        .sort((a, b) => b.sales - a.sales),
      trendData: Object.entries(trendTrends).map(([time, value]) => ({ time, value })),
      topItemsData: Object.entries(itemCounts)
        .sort((a, b) => b[1].revenue - a[1].revenue)
        .slice(0, 8)
        .map(([name, d]) => ({ name, revenue: d.revenue, qty: d.qty })),
    };
  }, [reportPeriod, customStart, customEnd, serviceData, directory, revenueData, employeesData]);

  const handleExportCSV = () => {
    const rows = [
      ["สรุปรายงานคลินิก SmilePet", `ช่วงเวลา: ${periodLabel}`],
      [],
      ["หัวข้อ", "ค่า"],
      ["ยอดขายรวม (บาท)", analytics.totalRevenue],
      ["จำนวนบิลทั้งหมด", analytics.totalTickets],
      ["ยอดซื้อเฉลี่ยต่อบิล (บาท)", Math.round(analytics.avgTicket)],
      ["จำนวนเคสบริการรวม", analytics.totalCases],
      ["สัตว์ป่วยใหม่ (ตัว)", analytics.newPetsCount],
      [],
      ["ช่องทางชำระเงิน", "ยอดเงิน (บาท)", "สัดส่วน (%)"],
      ...analytics.paymentData.map((p) => [p.name, p.value, `${p.percent}%`]),
      [],
      ["สินค้า/ยายอดนิยม", "จำนวน", "ยอดขาย (บาท)"],
      ...analytics.topItemsData.map((it) => [it.name, it.qty, it.revenue]),
    ];

    const csv =
      "\uFEFF" +
      rows
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smilepet-report-${periodLabel.replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="รายงานสถิติ & บัญชี (Reports)"
        subtitle={`วิเคราะห์ยอดขาย Loyverse เคสบริการ และสินค้าขายดี • ช่วงเวลา: ${periodLabel}`}
        actions={
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-xs transition-colors"
          >
            <Download size={14} />
            <span>ส่งออก CSV</span>
          </button>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          {/* Period Filter Segmented Control */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar w-fit max-w-full">
            {["วันนี้", "สัปดาห์นี้", "เดือนนี้", "รายปี", "กำหนดเอง", "ทั้งหมด"].map((period) => (
              <button
                key={period}
                onClick={() => setReportPeriod(period)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  reportPeriod === period
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {period}
              </button>
            ))}
          </div>

          {/* Custom Date Range Picker (visible when "กำหนดเอง" selected) */}
          {reportPeriod === "กำหนดเอง" && (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs">
              <Calendar size={14} className="text-mint-600 shrink-0" />
              <span className="font-semibold text-slate-600">จาก:</span>
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium text-slate-800 outline-none focus:border-mint-500"
              />
              <span className="font-semibold text-slate-600">ถึง:</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                max={todayIso}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium text-slate-800 outline-none focus:border-mint-500"
              />
            </div>
          )}
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            title="ยอดขายรวม (Loyverse)"
            value={
              revLoading
                ? "..."
                : `฿${new Intl.NumberFormat("th-TH").format(analytics.totalRevenue)}`
            }
            subtitle={`ช่วง: ${periodLabel}`}
            icon={DollarSign}
            colorScheme="mint"
          />
          <StatCard
            title="ยอดซื้อเฉลี่ย / บิล"
            value={revLoading ? "..." : `฿${Math.round(analytics.avgTicket).toLocaleString()}`}
            subtitle="Average Ticket"
            icon={CreditCard}
            colorScheme="blue"
          />
          <StatCard
            title="จำนวนบิลทั้งหมด"
            value={revLoading ? "-" : `${analytics.totalTickets} บิล`}
            subtitle="จาก Loyverse POS"
            icon={FileText}
            colorScheme="purple"
          />
          <StatCard
            title="เคสบริการรวม"
            value={isLoading ? "-" : `${analytics.totalCases} เคส`}
            subtitle="OPD + อาบน้ำ + โรงแรม"
            icon={Activity}
            colorScheme="orange"
          />
          <StatCard
            title="สัตว์ป่วยใหม่"
            value={`${analytics.newPetsCount} ตัว`}
            subtitle={`สุนัข ${analytics.dogsCount} • แมว ${analytics.catsCount}`}
            icon={Users}
            colorScheme="mint"
          />
        </div>

        {/* Row 1: Trend Chart (8 cols) + Service Mix (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp size={16} className="text-mint-600" />
                  เทรนด์ยอดขาย ({periodLabel})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  แสดงยอดขายแยกตามช่วงเวลาจาก Loyverse POS
                </p>
              </div>
              <span className="text-sm font-bold text-mint-700 tabular-nums">
                ฿{new Intl.NumberFormat("th-TH").format(analytics.totalRevenue)}
              </span>
            </div>

            <div className="h-72 w-full">
              {revLoading ? (
                <div className="h-full w-full bg-slate-50 rounded-xl animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.trendData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="reportSalesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16a34a" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickFormatter={(val) => `฿${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                    />
                    <Tooltip
                      formatter={(value: any) => [`฿${Number(value).toLocaleString()}`, "ยอดขาย"]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#16a34a"
                      strokeWidth={2.5}
                      fill="url(#reportSalesGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Service Cases Mix */}
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
                <Activity size={16} className="text-blue-600" />
                สัดส่วนเคสแต่ละแผนก
              </h2>
              <div className="space-y-4">
                {analytics.casesData.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{item.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {isLoading ? "..." : `${item.amount} เคส (${Math.round(item.percent)}%)`}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color} rounded-full transition-all duration-700`}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-2.5">
                สัตว์ป่วยใหม่ในช่วงนี้ ({analytics.newPetsCount} ตัว)
              </p>
              <div className="grid grid-cols-3 text-center gap-2">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-base">🐶</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{analytics.dogsCount}</p>
                  <p className="text-[11px] text-slate-500">สุนัข</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-base">🐱</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{analytics.catsCount}</p>
                  <p className="text-[11px] text-slate-500">แมว</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-base">🐰</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{analytics.otherCount}</p>
                  <p className="text-[11px] text-slate-500">อื่นๆ</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Payment Methods (4) + Staff KPI (4) + Top Items (4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Payment Methods */}
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <CreditCard size={16} className="text-blue-600" />
              ช่องทางชำระเงิน
            </h2>
            {analytics.paymentData.length > 0 ? (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.paymentData}
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {analytics.paymentData.map((_, index) => (
                          <Cell key={index} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: any) => `฿${Number(v).toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 mt-2 pt-3 border-t border-slate-100">
                  {analytics.paymentData.map((p, idx) => (
                    <div key={p.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-700 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                        />
                        {p.name}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        ฿{Number(p.value).toLocaleString()}{" "}
                        <span className="text-slate-400 font-normal">({p.percent}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                ยังไม่มีข้อมูลการชำระเงินในช่วงเวลานี้
              </div>
            )}
          </div>

          {/* Staff KPI */}
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Users size={16} className="text-orange-500" />
              ยอดขายตามพนักงาน (Staff KPI)
            </h2>
            {analytics.staffData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.staffData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: "#334155" }}
                      width={90}
                    />
                    <Tooltip formatter={(v: any) => [`฿${Number(v).toLocaleString()}`, "ยอดขาย"]} />
                    <Bar dataKey="sales" radius={[0, 6, 6, 0]}>
                      {analytics.staffData.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                ยังไม่มีข้อมูลยอดขายพนักงานในช่วงเวลานี้
              </div>
            )}
          </div>

          {/* Top Selling Items Table */}
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Award size={16} className="text-mint-600" />
              สินค้า / ยาขายดี (Top 8)
            </h2>
            {analytics.topItemsData.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {analytics.topItemsData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                          idx < 3
                            ? "bg-mint-100 text-mint-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-medium text-slate-800 truncate">{item.name}</span>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="font-bold text-slate-900">
                        ฿{Number(item.revenue).toLocaleString()}
                      </span>
                      <span className="text-slate-400 ml-1.5">({item.qty})</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                ยังไม่มีรายการสินค้าในช่วงเวลานี้
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
