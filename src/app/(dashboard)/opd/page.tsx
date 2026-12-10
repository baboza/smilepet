"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { format, isToday, isThisWeek, isThisMonth } from "date-fns";
import {
  Plus,
  FileHeart,
  ChevronRight,
  ChevronLeft,
  Activity,
  Calendar,
  Paperclip,
  Stethoscope,
  X,
  Image as ImageIcon,
  ExternalLink,
  Syringe,
  Receipt,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const TREATMENT_LABELS: Record<string, string> = {
  Injection: "ฉีดยา",
  Fluid: "ให้น้ำเกลือ",
  Medication: "จ่ายยา",
  Xray: "เอกซเรย์",
  BloodChemistry: "ตรวจเลือด",
  Hospitalization: "แอดมิท",
};

const fetchOpdList = async () => {
  const [opdSnap, gsSnap, billSnap] = await Promise.all([
    getDocs(query(collection(db, "opd_records"), orderBy("createdAt", "desc"), limit(200))),
    getDocs(query(collection(db, "gs_records"), orderBy("date", "desc"), limit(200))),
    getDocs(collection(db, "linked_receipts")),
  ]);
  return {
    opd: opdSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    gs: gsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
    bills: billSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })),
  };
};

export default function OPDPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<"ทั้งหมด" | "วันนี้" | "สัปดาห์นี้" | "เดือนนี้">("ทั้งหมด");
  const [typeFilter, setTypeFilter] = useState<"ทั้งหมด" | "OPD" | "GS" | "BILL">("ทั้งหมด");
  const [onlyWithFiles, setOnlyWithFiles] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: rawRecords, isLoading } = useQuery({
    queryKey: ["opdRecords"],
    queryFn: fetchOpdList,
  });

  const opdRecords = useMemo(() => {
    if (!rawRecords) return [];

    const billsByNumber = new Map<string, any>();
    (rawRecords.bills || []).forEach((b: any) => {
      billsByNumber.set(String(b.receipt_number || b.id), b);
    });
    const usedBillIds = new Set<string>();

    const mappedOpd = (rawRecords.opd || []).map((r: any) => {
      const pet = directory?.petsMap.get(r.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const matchedBill = r.receiptNumber ? billsByNumber.get(String(r.receiptNumber)) : undefined;
      if (matchedBill) usedBillIds.add(matchedBill.id);

      const ccParts = [
        ...(Array.isArray(r.chiefComplaint?.items) ? r.chiefComplaint.items : []),
        r.chiefComplaint?.others,
      ].filter(Boolean);

      const diagParts = [
        ...(Array.isArray(r.diagnosis) ? r.diagnosis : r.diagnosis ? [r.diagnosis] : []),
        r.diagnosisOthers,
      ].filter(Boolean);

      const treatments = [
        ...(r.treatment
          ? Object.entries(r.treatment)
              .filter(([, v]) => v === true)
              .map(([k]) => TREATMENT_LABELS[k] || k)
          : []),
        ...(matchedBill
          ? [
              `บิล #${matchedBill.receipt_number || matchedBill.id}`,
              matchedBill.total_money
                ? `฿${Number(matchedBill.total_money).toLocaleString()}`
                : null,
            ].filter(Boolean)
          : []),
      ] as string[];

      const attachments = Array.isArray(r.attachments) ? r.attachments : [];

      const rawDate = r.createdAt ? new Date(r.createdAt) : r.date ? new Date(r.date) : null;
      const validDate = rawDate && !isNaN(rawDate.getTime()) ? rawDate : null;

      return {
        id: r.id,
        recordType: "OPD" as const,
        petId: r.petId || "",
        petName: pet?.name || "ไม่ระบุชื่อ",
        petSpecies: pet?.species || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || "ไม่ระบุเจ้าของ",
        ownerId: owner?.id || "",
        chiefComplaint: ccParts.join(", ") || "-",
        diagnosis: diagParts.join(", ") || "ไม่ระบุ",
        treatments,
        attachments,
        weight: r.physicalExam?.weight || "",
        general: r.physicalExam?.general || "",
        temperature: r.physicalExam?.temperature || "",
        notes: r.notes || "",
        dateObj: validDate,
        dateStr: validDate ? format(validDate, "dd/MM/yyyy") : r.date || "-",
        timeStr: validDate && r.createdAt ? format(validDate, "HH:mm") : "",
      };
    });

    const mappedGs = (rawRecords.gs || []).map((g: any) => {
      const pet = directory?.petsMap.get(g.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;

      const rawDate = g.date
        ? new Date(`${g.date}T10:00:00`)
        : g.createdAt
          ? new Date(g.createdAt)
          : null;
      const validDate = rawDate && !isNaN(rawDate.getTime()) ? rawDate : null;

      const treatments = [
        "ฉีด GS-441524",
        g.doseMl ? `${g.doseMl} ml` : null,
        g.autoDaily ? "อัตโนมัติ" : null,
      ].filter(Boolean) as string[];

      return {
        id: `gs_${g.id}`,
        recordType: "GS" as const,
        dayNumber: g.dayNumber || 1,
        doseMl: g.doseMl || "",
        site: g.site || "",
        petId: g.petId || "",
        petName: pet?.name || "ไม่ระบุชื่อ",
        petSpecies: pet?.species || "แมว",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || "ไม่ระบุเจ้าของ",
        ownerId: owner?.id || "",
        chiefComplaint: "รักษา FIP (ฉีด GS-441524 รายวัน)",
        diagnosis: `ฉีด GS เข็มที่ ${g.dayNumber || "-"}${g.site ? ` (${g.site})` : ""}`,
        treatments,
        attachments: [],
        weight: g.weight || "",
        general: g.site || "",
        temperature: "",
        notes: g.notes || "",
        dateObj: validDate,
        dateStr: validDate ? format(validDate, "dd/MM/yyyy") : g.date || "-",
        timeStr: "",
      };
    });

    const mappedBills = (rawRecords.bills || [])
      .filter((b: any) => !usedBillIds.has(b.id) && !b.opdRecordId)
      .map((b: any) => {
      const pet = directory?.petsMap.get(b.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const lineItems = Array.isArray(b.line_items) ? b.line_items : [];
      const receiptNumber = b.receipt_number || b.id;
      const totalMoney = Number(b.total_money || 0);

      const rawDate = b.receipt_date
        ? new Date(b.receipt_date)
        : b.linkedAt
          ? new Date(b.linkedAt)
          : null;
      const validDate = rawDate && !isNaN(rawDate.getTime()) ? rawDate : null;

      const itemsSummary = lineItems
        .map((it: any) => {
          const name = it.item_name || it.name || "รายการ";
          const qty = it.quantity || 1;
          return qty > 1 ? `${name} x${qty}` : name;
        })
        .join(", ");

      return {
        id: `bill_${b.id}`,
        recordType: "BILL" as const,
        receiptNumber,
        totalMoney,
        lineItems,
        petId: b.petId || "",
        petName: pet?.name || b.petName || "ไม่ระบุชื่อ",
        petSpecies: pet?.species || b.petSpecies || "สุนัข",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        ownerName: owner?.name || b.ownerName || "ไม่ระบุเจ้าของ",
        ownerId: owner?.id || b.ownerId || "",
        chiefComplaint: `เลขที่บิล #${receiptNumber}`,
        diagnosis: itemsSummary || `บิลค่ารักษา/บริการ #${receiptNumber}`,
        treatments: [
          "บิลที่ผูกแล้ว",
          totalMoney > 0 ? `฿${totalMoney.toLocaleString()}` : null,
        ].filter(Boolean) as string[],
        attachments: [],
        weight: "",
        general: `#${receiptNumber}`,
        temperature: "",
        notes: "",
        dateObj: validDate,
        dateStr: validDate ? format(validDate, "dd/MM/yyyy") : "-",
        timeStr: validDate ? format(validDate, "HH:mm") : "",
      };
    });

    return [...mappedOpd, ...mappedGs, ...mappedBills].sort(
      (a, b) => (b.dateObj?.getTime() || 0) - (a.dateObj?.getTime() || 0)
    );
  }, [rawRecords, directory]);

  const stats = useMemo(() => {
    let todayCount = 0;
    let weekCount = 0;
    let withFilesCount = 0;

    for (const r of opdRecords) {
      if (r.dateObj) {
        if (isToday(r.dateObj)) todayCount++;
        if (isThisWeek(r.dateObj, { weekStartsOn: 1 })) weekCount++;
      }
      if (r.attachments.length > 0) withFilesCount++;
    }
    return { total: opdRecords.length, todayCount, weekCount, withFilesCount };
  }, [opdRecords]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opdRecords.filter((r) => {
      if (typeFilter !== "ทั้งหมด" && r.recordType !== typeFilter) return false;
      if (onlyWithFiles && r.attachments.length === 0) return false;

      if (dateFilter !== "ทั้งหมด") {
        if (!r.dateObj) return false;
        if (dateFilter === "วันนี้" && !isToday(r.dateObj)) return false;
        if (dateFilter === "สัปดาห์นี้" && !isThisWeek(r.dateObj, { weekStartsOn: 1 })) return false;
        if (dateFilter === "เดือนนี้" && !isThisMonth(r.dateObj)) return false;
      }

      if (!q) return true;
      return (
        r.petName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.diagnosis.toLowerCase().includes(q) ||
        r.chiefComplaint.toLowerCase().includes(q) ||
        ("receiptNumber" in r && r.receiptNumber && String(r.receiptNumber).toLowerCase().includes(q))
      );
    });
  }, [opdRecords, searchQuery, dateFilter, typeFilter, onlyWithFiles]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, dateFilter, typeFilter, onlyWithFiles, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginated = filtered.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ประวัติการรักษา (OPD)"
        subtitle="บันทึกการตรวจรักษา อาการสำคัญ การวินิจฉัย แผนการรักษา และไฟล์ผลตรวจ"
        actions={
          <Link
            href="/opd/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>สร้าง OPD ใหม่</span>
          </Link>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ค้นหาชื่อสัตว์, เจ้าของ, อาการสำคัญ หรือการวินิจฉัย..."
            className="flex-1 max-w-xl"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(["ทั้งหมด", "วันนี้", "สัปดาห์นี้", "เดือนนี้"] as const).map((period) => (
                <button
                  key={period}
                  onClick={() => setDateFilter(period)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    dateFilter === period
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(["ทั้งหมด", "OPD", "GS", "BILL"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    typeFilter === t
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {t === "GS" ? "ฉีด GS" : t === "BILL" ? "บิลรักษา" : t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyWithFiles((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                onlyWithFiles
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Paperclip size={13} />
              <span>มีไฟล์แล็บ/X-Ray</span>
            </button>
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="OPD วันนี้"
            value={isLoading ? "-" : stats.todayCount}
            subtitle="เคสที่บันทึกวันนี้"
            icon={Activity}
            colorScheme="blue"
            onClick={() => setDateFilter(dateFilter === "วันนี้" ? "ทั้งหมด" : "วันนี้")}
          />
          <StatCard
            title="OPD สัปดาห์นี้"
            value={isLoading ? "-" : stats.weekCount}
            subtitle="จันทร์ – อาทิตย์"
            icon={Calendar}
            colorScheme="mint"
            onClick={() => setDateFilter(dateFilter === "สัปดาห์นี้" ? "ทั้งหมด" : "สัปดาห์นี้")}
          />
          <StatCard
            title="รายการล่าสุดที่โหลด"
            value={isLoading ? "-" : stats.total}
            subtitle="สูงสุด 200 รายการล่าสุด"
            icon={FileHeart}
            colorScheme="purple"
            onClick={() => setDateFilter("ทั้งหมด")}
          />
          <StatCard
            title="มีไฟล์ผลตรวจแนบ"
            value={isLoading ? "-" : stats.withFilesCount}
            subtitle="ค่าเลือด / X-Ray / Lab"
            icon={Paperclip}
            colorScheme="orange"
            onClick={() => setOnlyWithFiles((v) => !v)}
          />
        </div>

        {/* Main List */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(7)].map((_, i) => (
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
                      <th className="py-3 px-5">วัน / เวลา</th>
                      <th className="py-3 px-4">สัตว์เลี้ยง & เจ้าของ</th>
                      <th className="py-3 px-4">อาการ & การวินิจฉัย</th>
                      <th className="py-3 px-4">แผนการรักษา / ไฟล์แนบ</th>
                      <th className="py-3 px-4">น้ำหนัก</th>
                      <th className="py-3 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginated.map((rec) => (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedRecord(rec)}
                        className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <p className="font-semibold text-slate-900 tabular-nums">{rec.dateStr}</p>
                          {rec.timeStr && (
                            <p className="text-xs text-slate-400 tabular-nums">{rec.timeStr} น.</p>
                          )}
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
                              <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-sm shrink-0">
                                {rec.petSpecies === "แมว" ? "🐱" : "🐶"}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                                {rec.petName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{rec.ownerName}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 max-w-md">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {rec.recordType === "GS" && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 shrink-0">
                                <Syringe size={10} /> GS
                              </span>
                            )}
                            {rec.recordType === "BILL" && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                <Receipt size={10} /> บิล
                              </span>
                            )}
                            <p className="font-semibold text-slate-800 truncate">{rec.diagnosis}</p>
                          </div>
                          {rec.chiefComplaint !== "-" && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              อาการ: {rec.chiefComplaint}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {rec.treatments.slice(0, 3).map((t: string) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700"
                              >
                                {t}
                              </span>
                            ))}
                            {rec.treatments.length > 3 && (
                              <span className="text-[11px] text-slate-400">
                                +{rec.treatments.length - 3}
                              </span>
                            )}
                            {rec.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                <Paperclip size={11} /> {rec.attachments.length}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap text-xs font-medium">
                          {rec.weight ? `${rec.weight} kg` : "-"}
                        </td>

                        <td
                          className="py-3.5 px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {rec.petId && (
                              <Link
                                href={`/opd/new?petId=${rec.petId}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                              >
                                <Stethoscope size={13} /> ตรวจซ้ำ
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
                  onClick={() => setSelectedRecord(rec)}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-base shrink-0">
                        {rec.petSpecies === "แมว" ? "🐱" : "🐶"}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">{rec.petName}</p>
                        <p className="text-xs text-slate-500 truncate">{rec.ownerName}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-slate-900 tabular-nums">{rec.dateStr}</p>
                      {rec.timeStr && (
                        <p className="text-[11px] text-slate-400 tabular-nums">{rec.timeStr} น.</p>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 pt-2 border-t border-slate-100 line-clamp-2">
                    {rec.recordType === "GS" && (
                      <span className="inline-flex items-center gap-1 mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                        GS
                      </span>
                    )}
                    {rec.recordType === "BILL" && (
                      <span className="inline-flex items-center gap-1 mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        บิล
                      </span>
                    )}
                    <span className="font-semibold text-slate-900">
                      {rec.recordType === "BILL" ? "รายการ:" : "วินิจฉัย:"}
                    </span>{" "}
                    {rec.diagnosis}
                  </p>
                  {rec.attachments.length > 0 && (
                    <span className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700">
                      <Paperclip size={11} /> แนบไฟล์ {rec.attachments.length} รายการ
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Pagination Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200/80 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  แสดง {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, filtered.length)} จาก{" "}
                  <strong className="text-slate-900">{filtered.length}</strong> รายการ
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
            <FileHeart size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบประวัติการรักษาในเงื่อนไขที่เลือก</p>
          </div>
        )}
      </div>

      {/* OPD Quick Detail Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedRecord(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedRecord.petName} ({selectedRecord.petSpecies})
                </h3>
                <p className="text-xs text-slate-500">
                  เจ้าของ: {selectedRecord.ownerName} • {selectedRecord.dateStr}{" "}
                  {selectedRecord.timeStr ? `${selectedRecord.timeStr} น.` : ""}
                </p>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-sm max-h-[70vh] overflow-y-auto">
              {selectedRecord.recordType === "BILL" ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5 bg-emerald-50/70 border border-emerald-100 p-3 rounded-xl text-xs">
                    <div>
                      <p className="text-emerald-700/70">เลขที่ใบเสร็จ</p>
                      <p className="font-bold text-slate-900 mt-0.5">#{selectedRecord.receiptNumber}</p>
                    </div>
                    <div>
                      <p className="text-emerald-700/70">จำนวนรายการ</p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {selectedRecord.lineItems?.length || 0} รายการ
                      </p>
                    </div>
                    <div>
                      <p className="text-emerald-700/70">ยอดรวมสุทธิ</p>
                      <p className="font-bold text-emerald-700 mt-0.5 tabular-nums">
                        ฿{Number(selectedRecord.totalMoney || 0).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-400 mb-1.5">
                      รายการในบิล (ดึงอัตโนมัติจาก POS/ยอดขาย)
                    </p>
                    {selectedRecord.lineItems?.length > 0 ? (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {selectedRecord.lineItems.map((it: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between px-3 py-2 text-xs bg-white">
                            <span className="font-medium text-slate-800">
                              {it.item_name || it.name || "รายการ"}{" "}
                              <span className="text-slate-400">x{it.quantity || 1}</span>
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums">
                              ฿{Number(it.total_money ?? (it.price || 0) * (it.quantity || 1)).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">ไม่มีรายละเอียดรายการสินค้าในบิลนี้</p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl text-xs">
                    <div>
                      <p className="text-slate-400">น้ำหนัก</p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {selectedRecord.weight ? `${selectedRecord.weight} kg` : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">
                        {selectedRecord.recordType === "GS" ? "ตำแหน่งฉีด" : "General"}
                      </p>
                      <p className="font-bold text-slate-900 mt-0.5">{selectedRecord.general || "-"}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">
                        {selectedRecord.recordType === "GS" ? "ปริมาณยา" : "Temp"}
                      </p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {selectedRecord.recordType === "GS"
                          ? selectedRecord.doseMl
                            ? `${selectedRecord.doseMl} ml`
                            : "-"
                          : selectedRecord.temperature || "-"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-400 mb-0.5">อาการสำคัญ (Chief Complaint)</p>
                    <p className="text-slate-800">{selectedRecord.chiefComplaint}</p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-400 mb-0.5">การวินิจฉัย (Diagnosis)</p>
                    <p className="font-semibold text-slate-900">{selectedRecord.diagnosis}</p>
                  </div>
                </>
              )}

              {selectedRecord.treatments.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-400 mb-1.5">แผนการรักษา (Treatment)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRecord.treatments.map((t: string) => (
                      <span
                        key={t}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-100"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedRecord.notes && (
                <div>
                  <p className="text-xs font-semibold text-slate-400 mb-0.5">หมายเหตุเพิ่มเติม</p>
                  <p className="text-slate-700 text-xs">{selectedRecord.notes}</p>
                </div>
              )}

              {selectedRecord.attachments.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-2">
                    ไฟล์ผลตรวจแนบ ({selectedRecord.attachments.length} ไฟล์)
                  </p>
                  <div className="space-y-1.5">
                    {selectedRecord.attachments.map((att: any, i: number) => (
                      <a
                        key={i}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-indigo-100 bg-indigo-50/50 hover:bg-indigo-50 text-xs font-semibold text-indigo-700 transition-colors"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <ImageIcon size={14} className="shrink-0" />
                          <span className="truncate">
                            [{att.category || "ไฟล์"}] {att.title || att.name}
                          </span>
                        </span>
                        <ExternalLink size={13} className="shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              {selectedRecord.petId && (
                <Link
                  href={`/opd/new?petId=${selectedRecord.petId}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100"
                >
                  <Stethoscope size={14} /> ตรวจซ้ำ (OPD ใหม่)
                </Link>
              )}
              {selectedRecord.ownerId && (
                <Link
                  href={`/patients/${selectedRecord.ownerId}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800"
                >
                  เปิดแฟ้มผู้ป่วย <ChevronRight size={14} />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
