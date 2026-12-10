"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  DollarSign,
  Receipt,
  ShoppingBag,
  Search,
  ChevronDown,
  RefreshCw,
  Edit3,
  ExternalLink,
  BookOpen,
  List,
  Banknote,
  QrCode,
  Calendar,
  Copy,
  Check,
  Printer,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/firebase/config";
import { collection, getDocs, doc, setDoc, deleteDoc, query, where, updateDoc } from "firebase/firestore";

import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

type DatePreset = "today" | "yesterday" | "7days" | "custom";
type ViewMode = "ledger" | "detailed";

const getBangkokDateStr = (date: Date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const formatThaiBuddhistDate = (dateStr: string) => {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y + 543}`;
};

const fetchReceiptsByRange = async (
  preset: DatePreset,
  customDate: string
) => {
  const now = new Date();
  const todayStr = getBangkokDateStr(now);

  let startStr = todayStr;
  let endStr = todayStr;

  if (preset === "yesterday") {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    startStr = getBangkokDateStr(yest);
    endStr = startStr;
  } else if (preset === "7days") {
    const sevenAgo = new Date(now);
    sevenAgo.setDate(sevenAgo.getDate() - 6);
    startStr = getBangkokDateStr(sevenAgo);
    endStr = todayStr;
  } else if (preset === "custom" && customDate) {
    startStr = customDate;
    endStr = customDate;
  }

  // Convert Bangkok 00:00:00 and 23:59:59 to UTC ISO
  const minUtc = new Date(`${startStr}T00:00:00+07:00`).toISOString().split(".")[0] + "Z";
  const maxUtc = new Date(`${endStr}T23:59:59+07:00`).toISOString().split(".")[0] + "Z";

  const res = await fetch(
    `/api/loyverse/receipts?min=${encodeURIComponent(minUtc)}&max=${encodeURIComponent(maxUtc)}`
  );
  if (!res.ok) throw new Error("Failed to fetch receipts");
  return res.json();
};

const fetchLinkedReceipts = async () => {
  const snap = await getDocs(collection(db, "linked_receipts"));
  const map: Record<string, any> = {};
  snap.docs.forEach((d) => {
    map[d.id] = d.data();
  });
  return map;
};

const classifyReceiptPayment = (receipt: any) => {
  const amt = Number(receipt.total_money || 0);
  const payments: any[] = Array.isArray(receipt.payments) ? receipt.payments : [];
  let cash = 0;
  let transfer = 0;
  let other = 0;

  if (payments.length === 0) {
    other = amt;
  } else {
    for (const p of payments) {
      const pAmt = Number(p.money_amount ?? amt);
      const name = String(p.name || p.type || "").toLowerCase();
      if (name.includes("สด") || name.includes("cash")) {
        cash += pAmt;
      } else if (
        name.includes("โอน") ||
        name.includes("qr") ||
        name.includes("prompt") ||
        name.includes("พร้อมเพย์") ||
        name.includes("transfer") ||
        name.includes("bank")
      ) {
        transfer += pAmt;
      } else {
        other += pAmt;
      }
    }
  }

  const isTransferOnly = transfer > 0 && cash === 0;
  const isCashOnly = cash > 0 && transfer === 0;
  const names = payments.map((p) => p.name).filter(Boolean).join(", ") || "-";

  return { cash, transfer, other, isTransferOnly, isCashOnly, names };
};

const getSpeciesPrefix = (species?: string) => {
  if (species === "แมว") return "C.";
  if (species === "สุนัข") return "D.";
  return "";
};

const PetThumb = ({
  imageUrl,
  name,
  species,
  sizeClass = "w-9 h-9",
}: {
  imageUrl?: string | null;
  name?: string;
  species?: string;
  sizeClass?: string;
}) => {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name || "Pet"}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full bg-slate-100 flex items-center justify-center text-sm shrink-0`}
    >
      {species === "แมว" ? "🐱" : "🐶"}
    </div>
  );
};

function SearchablePetSelect({
  pets,
  onSelect,
}: {
  pets: { id: string; name: string; species?: string; photoUrl?: string; ownerName: string; ownerId: string }[];
  onSelect: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredPets = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return pets.slice(0, 30);
    return pets
      .filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.ownerName.toLowerCase().includes(term)
      )
      .slice(0, 30);
  }, [pets, search]);

  return (
    <div className="relative w-full min-w-[200px]" ref={dropdownRef}>
      <div
        className="flex items-center justify-between w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white cursor-text focus-within:ring-2 focus-within:ring-mint-500/30 focus-within:border-mint-500 transition-all"
        onClick={() => setIsOpen(true)}
      >
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <Search size={12} className="text-slate-400 shrink-0" />
          <input
            type="text"
            className="w-full text-xs outline-none bg-transparent text-slate-900 placeholder-slate-400"
            placeholder="ระบุชื่อสัตว์ / เจ้าของ..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
          />
        </div>
        <ChevronDown size={12} className="text-slate-400 shrink-0" />
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
          {filteredPets.length > 0 ? (
            filteredPets.map((pet) => (
              <button
                type="button"
                key={pet.id}
                className="w-full text-left px-3 py-2 border-b last:border-b-0 border-slate-100 hover:bg-mint-50/60 transition-colors flex items-center gap-2.5"
                onClick={() => {
                  onSelect(pet.id);
                  setIsOpen(false);
                  setSearch("");
                }}
              >
                <PetThumb
                  imageUrl={pet.photoUrl}
                  name={pet.name}
                  species={pet.species}
                  sizeClass="w-8 h-8"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {getSpeciesPrefix(pet.species)} {pet.name}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">เจ้าของ: {pet.ownerName}</p>
                </div>
              </button>
            ))
          ) : (
            <div className="p-3 text-xs text-slate-400 text-center">ไม่พบชื่อที่ค้นหา</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SalesPage() {
  const [datePreset, setDatePreset] = useState<DatePreset>("today");
  const [customDate, setCustomDate] = useState(() => getBangkokDateStr());
  const [viewMode, setViewMode] = useState<ViewMode>("ledger");
  const [searchQuery, setSearchQuery] = useState("");
  const [linkFilter, setLinkFilter] = useState<"ทั้งหมด" | "ยังไม่ผูก" | "ผูกแล้ว">("ทั้งหมด");
  const [copiedDay, setCopiedDay] = useState<string | null>(null);

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch: refetchReceipts,
  } = useQuery({
    queryKey: ["loyverseReceipts", datePreset, customDate],
    queryFn: () => fetchReceiptsByRange(datePreset, customDate),
  });

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: linkedReceipts, refetch: refetchLinked } = useQuery({
    queryKey: ["linkedReceipts"],
    queryFn: fetchLinkedReceipts,
  });

  const petsList = useMemo(() => {
    if (!directory) return [];
    return directory.pets.map((p) => ({
      id: p.id,
      name: p.name,
      species: p.species || "",
      photoUrl: p.imageUrl || p.photoUrl || "",
      ownerId: p.ownerId || "",
      ownerName: directory.ownersMap.get(p.ownerId)?.name || "ไม่ระบุ",
    }));
  }, [directory]);

  const receipts = useMemo(() => {
    const raw: any[] = data?.receipts || [];
    return raw.filter((r) => r.receipt_type !== "REFUND");
  }, [data]);

  const paymentSummary = useMemo(() => {
    let total = 0;
    let cash = 0;
    let transfer = 0;
    let other = 0;
    let linked = 0;

    for (const r of receipts) {
      total += Number(r.total_money || 0);
      const p = classifyReceiptPayment(r);
      cash += p.cash;
      transfer += p.transfer;
      other += p.other;
      if (linkedReceipts?.[r.receipt_number]) linked++;
    }

    return {
      total,
      cash,
      transfer,
      other,
      linkedCount: linked,
      unlinkedCount: receipts.length - linked,
    };
  }, [receipts, linkedReceipts]);

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receipts.filter((r: any) => {
      const linked = linkedReceipts?.[r.receipt_number];
      if (linkFilter === "ผูกแล้ว" && !linked) return false;
      if (linkFilter === "ยังไม่ผูก" && linked) return false;
      if (!q) return true;
      return (
        String(r.receipt_number || "").toLowerCase().includes(q) ||
        (linked?.petName && linked.petName.toLowerCase().includes(q)) ||
        (linked?.ownerName && linked.ownerName.toLowerCase().includes(q)) ||
        (r.line_items || []).some((it: any) =>
          String(it.item_name || "").toLowerCase().includes(q)
        )
      );
    });
  }, [receipts, linkedReceipts, searchQuery, linkFilter]);

  // Group filtered receipts by Bangkok date for the Ledger Book View
  const ledgerByDay = useMemo(() => {
    const groups = new Map<
      string,
      {
        dateStr: string;
        thaiDate: string;
        items: any[];
        total: number;
        cash: number;
        transfer: number;
        other: number;
      }
    >();

    for (const r of filteredReceipts) {
      const dStr = getBangkokDateStr(new Date(r.receipt_date || r.created_at));
      if (!groups.has(dStr)) {
        groups.set(dStr, {
          dateStr: dStr,
          thaiDate: formatThaiBuddhistDate(dStr),
          items: [],
          total: 0,
          cash: 0,
          transfer: 0,
          other: 0,
        });
      }
      const g = groups.get(dStr)!;
      const p = classifyReceiptPayment(r);
      const amt = Number(r.total_money || 0);
      g.items.push({ receipt: r, payment: p });
      g.total += amt;
      g.cash += p.cash;
      g.transfer += p.transfer;
      g.other += p.other;
    }

    // Sort items chronologically inside each day (oldest -> newest like a notebook)
    const result = Array.from(groups.values());
    for (const g of result) {
      g.items.sort(
        (a, b) =>
          new Date(a.receipt.receipt_date || a.receipt.created_at).getTime() -
          new Date(b.receipt.receipt_date || b.receipt.created_at).getTime()
      );
    }
    return result;
  }, [filteredReceipts]);

  const handleLinkPet = async (receipt: any, petId: string) => {
    if (!petId) return;
    try {
      const pet = petsList.find((p) => p.id === petId);
      if (!pet) return;

      const receiptIso = receipt.created_at || new Date().toISOString();
      const bkkDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(
        new Date(receiptIso)
      );

      const [groomSnap, opdSnap, hotelSnap, vacSnap, paraSnap] = await Promise.all([
        getDocs(query(collection(db, "grooming_queues"), where("petId", "==", pet.id))),
        getDocs(query(collection(db, "opd_records"), where("petId", "==", pet.id))),
        getDocs(query(collection(db, "hotel_bookings"), where("petId", "==", pet.id))),
        getDocs(query(collection(db, "vaccinations"), where("petId", "==", pet.id))),
        getDocs(query(collection(db, "parasite_preventions"), where("petId", "==", pet.id))),
      ]);

      const matchGroom = groomSnap.docs.find((d) => {
        const g = d.data();
        if (g.receiptNumber) return false;
        const gDate = g.bookingDate || (g.createdAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(g.createdAt)) : "");
        return gDate === bkkDate;
      });

      const matchOpd = opdSnap.docs.find((d) => {
        const o = d.data();
        if (o.receiptNumber) return false;
        const oDate = o.date || (o.createdAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(o.createdAt)) : "");
        return oDate === bkkDate;
      });

      const matchHotel = hotelSnap.docs.find((d) => {
        const h = d.data();
        if (h.receiptNumber) return false;
        return h.status === "เช็คอินแล้ว" || h.checkOut === bkkDate || h.checkIn === bkkDate;
      });

      const matchVac = vacSnap.docs.find((d) => {
        const v = d.data();
        return !v.receiptNumber && v.date === bkkDate;
      });

      const matchPara = paraSnap.docs.find((d) => {
        const p = d.data();
        return !p.receiptNumber && p.date === bkkDate;
      });

      await setDoc(doc(db, "linked_receipts", receipt.receipt_number), {
        receipt_number: receipt.receipt_number,
        petId: pet.id,
        petName: pet.name,
        petSpecies: pet.species || "",
        ownerId: pet.ownerId || "",
        ownerName: pet.ownerName || "",
        linkedAt: new Date().toISOString(),
        receipt_date: receiptIso,
        total_money: receipt.total_money,
        ...(matchGroom ? { groomingQueueId: matchGroom.id } : {}),
        ...(matchOpd ? { opdRecordId: matchOpd.id } : {}),
        ...(matchHotel ? { hotelBookingId: matchHotel.id } : {}),
        ...(matchVac ? { vaccineRecordId: matchVac.id } : {}),
        ...(matchPara ? { parasiteRecordId: matchPara.id } : {}),
        line_items: receipt.line_items || [],
      });

      if (matchGroom) {
        await updateDoc(doc(db, "grooming_queues", matchGroom.id), {
          receiptNumber: receipt.receipt_number,
          paid: true,
        });
      }
      if (matchOpd) {
        await updateDoc(doc(db, "opd_records", matchOpd.id), {
          receiptNumber: receipt.receipt_number,
        });
      }
      if (matchHotel) {
        await updateDoc(doc(db, "hotel_bookings", matchHotel.id), {
          receiptNumber: receipt.receipt_number,
          paid: true,
        });
      }
      if (matchVac) {
        await updateDoc(doc(db, "vaccinations", matchVac.id), {
          receiptNumber: receipt.receipt_number,
        });
      }
      if (matchPara) {
        await updateDoc(doc(db, "parasite_preventions", matchPara.id), {
          receiptNumber: receipt.receipt_number,
        });
      }

      refetchLinked();
    } catch (e) {
      console.error("Error linking pet:", e);
      alert("เกิดข้อผิดพลาดในการบันทึก");
    }
  };

  const handleUnlinkPet = async (receiptNumber: string) => {
    if (window.confirm("ต้องการแก้ไขการผูกบิลนี้ใช่หรือไม่?")) {
      try {
        await deleteDoc(doc(db, "linked_receipts", receiptNumber));
        refetchLinked();
      } catch (e) {
        console.error("Error unlinking pet:", e);
        alert("เกิดข้อผิดพลาดในการแก้ไข");
      }
    }
  };

  const handleCopyDayLedger = (dayGroup: (typeof ledgerByDay)[number]) => {
    const lines = dayGroup.items.map(({ receipt, payment }) => {
      const linked = linkedReceipts?.[receipt.receipt_number];
      const petObj = linked?.petId ? directory?.petsMap.get(linked.petId) : undefined;
      const prefix = getSpeciesPrefix(petObj?.species || linked?.petSpecies);
      const caseName = linked ? `${prefix} ${linked.petName}`.trim() : `บิล #${receipt.receipt_number}`;
      const itemsText = (receipt.line_items || [])
        .map((it: any) => `${it.item_name}${Number(it.quantity) > 1 ? ` x${it.quantity}` : ""}`)
        .join(", ");
      const amt = Number(receipt.total_money || 0);
      const amtText = payment.isTransferOnly ? `<${amt}>` : `${amt}`;
      return `- ${caseName} | ${itemsText || "-"} | ${amtText}`;
    });

    const summaryText = [
      `📅 วันที่ ${dayGroup.thaiDate}`,
      ...lines,
      `— สรุปยอด —`,
      `รวมทั้งหมด: ${dayGroup.total.toLocaleString()} บาท (${dayGroup.items.length} บิล)`,
      `เงินสด: ${dayGroup.cash.toLocaleString()} บาท`,
      `โอน/QR: ${dayGroup.transfer.toLocaleString()} บาท`,
    ].join("\n");

    navigator.clipboard.writeText(summaryText);
    setCopiedDay(dayGroup.dateStr);
    setTimeout(() => setCopiedDay(null), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="สมุดบัญชี & ยอดขายรายวัน (Loyverse)"
        subtitle="เช็คยอดเงินสด / เงินโอน รายวันแบบสมุดบัญชี พร้อมผูกบิลเข้ากับสัตว์เลี้ยง"
        actions={
          <>
            <button
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-xs transition-colors print:hidden"
            >
              <Printer size={15} />
              <span>พิมพ์</span>
            </button>
            <button
              onClick={() => {
                refetchReceipts();
                refetchLinked();
              }}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-xs transition-colors disabled:opacity-60 print:hidden"
            >
              <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
              <span>รีเฟรชบิล</span>
            </button>
            <Link
              href="/pos"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors print:hidden"
            >
              <ShoppingBag size={15} />
              <span>คิดเงิน (POS)</span>
            </Link>
          </>
        }
      >
        <div className="space-y-3 print:hidden">
          {/* Date Filter + View Mode */}
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { key: "today" as const, label: "วันนี้" },
                  { key: "yesterday" as const, label: "เมื่อวาน" },
                  { key: "7days" as const, label: "7 วันล่าสุด" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setDatePreset(opt.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      datePreset === opt.key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Calendar size={13} className="text-slate-400" />
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => {
                    setCustomDate(e.target.value);
                    setDatePreset("custom");
                  }}
                  className="text-xs font-semibold text-slate-700 bg-transparent outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* View Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
              <button
                onClick={() => setViewMode("ledger")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === "ledger"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <BookOpen size={14} /> สมุดบัญชีรายวัน
              </button>
              <button
                onClick={() => setViewMode("detailed")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === "detailed"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <List size={14} /> รายละเอียดบิล
              </button>
            </div>
          </div>

          {/* Search + Link Filter */}
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="ค้นหาเลขบิล, ชื่อสัตว์, เจ้าของ หรือรายการสินค้า/ยา..."
              className="flex-1 max-w-xl"
            />
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
              {(["ทั้งหมด", "ยังไม่ผูก", "ผูกแล้ว"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setLinkFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    linkFilter === tab
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="สรุปยอดรวม"
            value={
              isLoading ? "..." : `฿${new Intl.NumberFormat("th-TH").format(paymentSummary.total)}`
            }
            subtitle={`${receipts.length} บิลในช่วงที่เลือก`}
            icon={DollarSign}
            colorScheme="mint"
          />
          <StatCard
            title="เงินสด (Cash)"
            value={
              isLoading ? "..." : `฿${new Intl.NumberFormat("th-TH").format(paymentSummary.cash)}`
            }
            subtitle="ยอดเงินสดที่ต้องตรงกับเก๊ะ"
            icon={Banknote}
            colorScheme="blue"
          />
          <StatCard
            title="โอนเงิน / QR (< >)"
            value={
              isLoading
                ? "..."
                : `฿${new Intl.NumberFormat("th-TH").format(paymentSummary.transfer)}`
            }
            subtitle={
              paymentSummary.other > 0
                ? `อื่นๆ ฿${paymentSummary.other.toLocaleString()}`
                : "ยอดโอนเข้าบัญชี"
            }
            icon={QrCode}
            colorScheme="purple"
          />
          <StatCard
            title="ผูกประวัติสัตว์"
            value={isLoading ? "-" : `${paymentSummary.linkedCount} / ${receipts.length}`}
            subtitle={
              paymentSummary.unlinkedCount > 0
                ? `รอระบุสัตว์เลี้ยง ${paymentSummary.unlinkedCount} บิล`
                : "ผูกครบทุกบิลแล้ว"
            }
            icon={Receipt}
            colorScheme="orange"
            onClick={() => setLinkFilter(linkFilter === "ยังไม่ผูก" ? "ทั้งหมด" : "ยังไม่ผูก")}
          />
        </div>

        {/* Main Content */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-slate-200/80">
            <p className="text-sm font-semibold text-red-600">
              เกิดข้อผิดพลาดในการดึงข้อมูลบิลจาก Loyverse
            </p>
          </div>
        ) : filteredReceipts.length > 0 ? (
          viewMode === "ledger" ? (
            /* Daily Ledger Book View (Matches Clinic Notebook Format) */
            <div className="space-y-5">
              {ledgerByDay.map((dayGroup) => (
                <div
                  key={dayGroup.dateStr}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-visible shadow-xs"
                >
                  {/* Day Header */}
                  <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 rounded-t-2xl">
                    <div className="flex items-center gap-2.5">
                      <Calendar size={16} className="text-mint-600" />
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                        วันที่ {dayGroup.thaiDate}
                      </h2>
                      <span className="px-2 py-0.5 text-[11px] font-bold bg-white border border-slate-200 text-slate-600 rounded-full">
                        {dayGroup.items.length} รายการ
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 hidden sm:inline">
                        หมายเหตุ: <span className="text-blue-700 font-semibold">&lt;ยอดเงิน&gt;</span> = โอน/QR, ตัวเลขปกติ = เงินสด
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyDayLedger(dayGroup)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors print:hidden"
                      >
                        {copiedDay === dayGroup.dateStr ? (
                          <>
                            <Check size={13} className="text-mint-600" /> คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy size={13} /> คัดลอกสรุปวัน
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Desktop Ledger Table */}
                  <div className="hidden md:block overflow-visible">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/80 bg-slate-50/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <th className="py-2.5 px-4 w-[11%]">เวลา / บิล</th>
                          <th className="py-2.5 px-4 w-[24%]">ชื่อสัตว์ (C./D.) & เจ้าของ</th>
                          <th className="py-2.5 px-4 w-[47%]">รายการ</th>
                          <th className="py-2.5 px-5 text-right w-[18%]">จำนวนเงิน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {dayGroup.items.map(({ receipt, payment }) => {
                          const linked = linkedReceipts?.[receipt.receipt_number];
                          const petObj = linked?.petId
                            ? directory?.petsMap.get(linked.petId)
                            : undefined;
                          const prefix = getSpeciesPrefix(
                            petObj?.species || linked?.petSpecies
                          );
                          const linkedOwnerId =
                            linked?.ownerId || petObj?.ownerId || "";
                          const timeStr = new Date(
                            receipt.receipt_date || receipt.created_at
                          ).toLocaleTimeString("th-TH", {
                            hour: "2-digit",
                            minute: "2-digit",
                          });
                          const itemsSummary = (receipt.line_items || [])
                            .map(
                              (it: any) =>
                                `${it.item_name}${Number(it.quantity) > 1 ? ` x${it.quantity}` : ""}`
                            )
                            .join(", ");
                          const amt = Number(receipt.total_money || 0);

                          return (
                            <tr
                              key={receipt.receipt_number}
                              className="hover:bg-slate-50/70 transition-colors"
                            >
                              <td className="py-3 px-4 whitespace-nowrap align-top">
                                <p className="text-xs font-bold text-slate-800 tabular-nums">
                                  {timeStr} น.
                                </p>
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  #{receipt.receipt_number}
                                </p>
                              </td>

                              <td className="py-3 px-4 align-top">
                                {linked ? (
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <PetThumb
                                        imageUrl={petObj?.imageUrl || petObj?.photoUrl}
                                        name={linked.petName}
                                        species={petObj?.species || linked?.petSpecies}
                                        sizeClass="w-9 h-9"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1">
                                          <span className="font-bold text-slate-900 truncate">
                                            {prefix ? `${prefix} ` : ""}
                                            {linked.petName}
                                          </span>
                                          {linkedOwnerId && (
                                            <Link
                                              href={`/patients/${linkedOwnerId}`}
                                              className="text-blue-500 hover:text-blue-700 shrink-0"
                                              title="เปิดแฟ้ม"
                                            >
                                              <ExternalLink size={12} />
                                            </Link>
                                          )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 truncate">
                                          {linked.ownerName || "-"}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => handleUnlinkPet(receipt.receipt_number)}
                                      className="p-1 text-slate-400 hover:text-blue-600 rounded print:hidden shrink-0"
                                      title="เปลี่ยนสัตว์เลี้ยง"
                                    >
                                      <Edit3 size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="print:hidden">
                                    <SearchablePetSelect
                                      pets={petsList}
                                      onSelect={(petId) => handleLinkPet(receipt, petId)}
                                    />
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-4 text-xs sm:text-sm text-slate-800 align-top">
                                {itemsSummary || "-"}
                              </td>

                              <td className="py-3 px-5 text-right whitespace-nowrap align-top">
                                {payment.isTransferOnly ? (
                                  <span
                                    className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200/80 tabular-nums"
                                    title={`ช่องทาง: ${payment.names}`}
                                  >
                                    &lt;{amt.toLocaleString()}&gt;
                                  </span>
                                ) : (
                                  <span
                                    className="text-sm font-bold text-slate-900 tabular-nums"
                                    title={`ช่องทาง: ${payment.names}`}
                                  >
                                    {amt.toLocaleString()}
                                  </span>
                                )}
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {payment.names}
                                </p>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>

                      {/* Day Summary Footer (— สรุปยอด —) */}
                      <tfoot>
                        <tr className="bg-amber-50/70 border-t-2 border-amber-200/80">
                          <td colSpan={2} className="py-3.5 px-4 text-xs text-slate-600">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                                <Banknote size={14} /> เงินสด: ฿{dayGroup.cash.toLocaleString()}
                              </span>
                              <span className="inline-flex items-center gap-1 font-semibold text-blue-800">
                                <QrCode size={14} /> โอน/QR: &lt;฿{dayGroup.transfer.toLocaleString()}&gt;
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs font-bold text-slate-700">
                            — สรุปยอด ({dayGroup.items.length} รายการ) —
                          </td>
                          <td className="py-3.5 px-5 text-right text-base font-extrabold text-slate-900 tabular-nums">
                            ฿{dayGroup.total.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Mobile Ledger List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {dayGroup.items.map(({ receipt, payment }) => {
                      const linked = linkedReceipts?.[receipt.receipt_number];
                      const petObj = linked?.petId
                        ? directory?.petsMap.get(linked.petId)
                        : undefined;
                      const prefix = getSpeciesPrefix(
                        petObj?.species || linked?.petSpecies
                      );
                      const timeStr = new Date(
                        receipt.receipt_date || receipt.created_at
                      ).toLocaleTimeString("th-TH", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      const itemsSummary = (receipt.line_items || [])
                        .map(
                          (it: any) =>
                            `${it.item_name}${Number(it.quantity) > 1 ? ` x${it.quantity}` : ""}`
                        )
                        .join(", ");
                      const amt = Number(receipt.total_money || 0);

                      return (
                        <div key={receipt.receipt_number} className="p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {linked && (
                                <PetThumb
                                  imageUrl={petObj?.imageUrl || petObj?.photoUrl}
                                  name={linked.petName}
                                  species={petObj?.species || linked?.petSpecies}
                                  sizeClass="w-10 h-10"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 truncate">
                                  {linked
                                    ? `${prefix ? `${prefix} ` : ""}${linked.petName}`
                                    : `บิล #${receipt.receipt_number}`}
                                </p>
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  {timeStr} น. {linked?.ownerName ? `• ${linked.ownerName}` : ""}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              {payment.isTransferOnly ? (
                                <span className="inline-block px-2 py-0.5 rounded-md text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 tabular-nums">
                                  &lt;{amt.toLocaleString()}&gt;
                                </span>
                              ) : (
                                <span className="text-sm font-bold text-slate-900 tabular-nums">
                                  {amt.toLocaleString()}
                                </span>
                              )}
                              <p className="text-[10px] text-slate-400">{payment.names}</p>
                            </div>
                          </div>
                          <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg">
                            {itemsSummary || "-"}
                          </p>
                          {!linked && (
                            <SearchablePetSelect
                              pets={petsList}
                              onSelect={(petId) => handleLinkPet(receipt, petId)}
                            />
                          )}
                        </div>
                      );
                    })}

                    <div className="p-3.5 bg-amber-50/70 border-t border-amber-200 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-emerald-800">
                          เงินสด: ฿{dayGroup.cash.toLocaleString()}
                        </p>
                        <p className="font-semibold text-blue-800">
                          โอน/QR: &lt;฿{dayGroup.transfer.toLocaleString()}&gt;
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-bold text-slate-600">— สรุปยอด —</p>
                        <p className="text-base font-extrabold text-slate-900 tabular-nums">
                          ฿{dayGroup.total.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Detailed POS View */
            <>
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-visible">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-5">เลขบิล / เวลา</th>
                      <th className="py-3 px-4">รายการสินค้า / บริการ</th>
                      <th className="py-3 px-4">ช่องทางชำระ</th>
                      <th className="py-3 px-4 text-right">ยอดรวม</th>
                      <th className="py-3 px-5 w-[32%]">ผูกกับสัตว์เลี้ยง & เจ้าของ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredReceipts.map((receipt: any) => {
                      const date = new Date(receipt.created_at);
                      const timeString = date.toLocaleTimeString("th-TH", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      const linkedData = linkedReceipts?.[receipt.receipt_number];
                      const linkedOwnerId =
                        linkedData?.ownerId ||
                        (linkedData?.petId
                          ? directory?.petsMap.get(linkedData.petId)?.ownerId
                          : "");
                      const payment = classifyReceiptPayment(receipt);

                      return (
                        <tr
                          key={receipt.receipt_number}
                          className="hover:bg-slate-50/70 transition-colors align-top"
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <p className="font-bold text-slate-900 tabular-nums">
                              #{receipt.receipt_number}
                            </p>
                            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                              {timeString} น.
                            </p>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              {(receipt.line_items || []).map((item: any, idx: number) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-3 text-xs"
                                >
                                  <span className="text-slate-700 truncate max-w-md">
                                    {item.item_name}{" "}
                                    <span className="text-slate-400">x{item.quantity}</span>
                                  </span>
                                  <span className="text-slate-500 tabular-nums shrink-0">
                                    ฿{new Intl.NumberFormat("th-TH").format(item.total_money)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                              {payment.names}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span className="text-sm font-bold text-mint-700 tabular-nums">
                              ฿{new Intl.NumberFormat("th-TH").format(receipt.total_money)}
                            </span>
                          </td>

                          <td className="py-3.5 px-5">
                            {linkedData ? (
                              (() => {
                                const petObj = linkedData.petId
                                  ? directory?.petsMap.get(linkedData.petId)
                                  : undefined;
                                return (
                                  <div className="flex items-center justify-between gap-2 bg-blue-50/70 px-3 py-2 rounded-xl border border-blue-100">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <PetThumb
                                        imageUrl={petObj?.imageUrl || petObj?.photoUrl}
                                        name={linkedData.petName}
                                        species={petObj?.species || linkedData.petSpecies}
                                        sizeClass="w-9 h-9"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-xs font-bold text-blue-900 truncate">
                                            น้อง: {linkedData.petName}
                                          </span>
                                          {linkedOwnerId && (
                                            <Link
                                              href={`/patients/${linkedOwnerId}`}
                                              className="text-blue-500 hover:text-blue-700 shrink-0"
                                              title="เปิดแฟ้มผู้ป่วย"
                                            >
                                              <ExternalLink size={12} />
                                            </Link>
                                          )}
                                        </div>
                                        <p className="text-[11px] text-blue-600 truncate">
                                          เจ้าของ: {linkedData.ownerName || "ไม่ระบุ"}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => handleUnlinkPet(receipt.receipt_number)}
                                      className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold bg-white text-blue-600 px-2.5 py-1 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
                                    >
                                      <Edit3 size={12} /> แก้ไข
                                    </button>
                                  </div>
                                );
                              })()
                            ) : (
                              <SearchablePetSelect
                                pets={petsList}
                                onSelect={(petId) => handleLinkPet(receipt, petId)}
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Detailed Cards */}
              <div className="md:hidden space-y-3">
                {filteredReceipts.map((receipt: any) => {
                  const date = new Date(receipt.created_at);
                  const timeString = date.toLocaleTimeString("th-TH", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const linkedData = linkedReceipts?.[receipt.receipt_number];

                  return (
                    <div
                      key={receipt.receipt_number}
                      className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            บิล #{receipt.receipt_number}
                          </p>
                          <p className="text-xs text-slate-400 tabular-nums">{timeString} น.</p>
                        </div>
                        <p className="text-base font-bold text-mint-700 tabular-nums">
                          ฿{new Intl.NumberFormat("th-TH").format(receipt.total_money)}
                        </p>
                      </div>

                      <div className="bg-slate-50/70 p-2.5 rounded-lg space-y-1 text-xs">
                        {(receipt.line_items || []).map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between text-slate-600">
                            <span className="truncate pr-2">
                              {item.item_name} x{item.quantity}
                            </span>
                            <span className="font-medium shrink-0 tabular-nums">
                              ฿{item.total_money}
                            </span>
                          </div>
                        ))}
                      </div>

                      {linkedData ? (
                        <div className="flex items-center justify-between bg-blue-50 px-3 py-2 rounded-lg text-xs">
                          <span className="font-bold text-blue-900">
                            น้อง: {linkedData.petName} ({linkedData.ownerName || "-"})
                          </span>
                          <button
                            onClick={() => handleUnlinkPet(receipt.receipt_number)}
                            className="text-blue-600 font-semibold"
                          >
                            แก้ไข
                          </button>
                        </div>
                      ) : (
                        <SearchablePetSelect
                          pets={petsList}
                          onSelect={(petId) => handleLinkPet(receipt, petId)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-14 text-center">
            <Receipt size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบบิลขายในช่วงเวลาที่เลือก</p>
          </div>
        )}
      </div>
    </div>
  );
}
