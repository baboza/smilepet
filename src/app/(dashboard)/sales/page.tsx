"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  DollarSign,
  Receipt,
  ShoppingBag,
  Search,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Edit3,
  ExternalLink,
} from "lucide-react";
import { db } from "@/lib/firebase/config";
import { collection, getDocs, doc, setDoc, deleteDoc } from "firebase/firestore";

import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const fetchReceipts = async () => {
  const res = await fetch("/api/loyverse/receipts");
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

function SearchablePetSelect({
  pets,
  onSelect,
}: {
  pets: { id: string; name: string; ownerName: string; ownerId: string }[];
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
    <div className="relative w-full min-w-[230px]" ref={dropdownRef}>
      <div
        className="flex items-center justify-between w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white cursor-text focus-within:ring-2 focus-within:ring-mint-500/30 focus-within:border-mint-500 transition-all"
        onClick={() => setIsOpen(true)}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Search size={13} className="text-slate-400 shrink-0" />
          <input
            type="text"
            className="w-full text-xs outline-none bg-transparent text-slate-900 placeholder-slate-400"
            placeholder="เลือกสัตว์เลี้ยง / ชื่อเจ้าของ..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
          />
        </div>
        <ChevronDown size={13} className="text-slate-400 shrink-0" />
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
          {filteredPets.length > 0 ? (
            filteredPets.map((pet) => (
              <button
                type="button"
                key={pet.id}
                className="w-full text-left px-3 py-2 border-b last:border-b-0 border-slate-100 hover:bg-mint-50/60 transition-colors"
                onClick={() => {
                  onSelect(pet.id);
                  setIsOpen(false);
                  setSearch("");
                }}
              >
                <p className="text-xs font-semibold text-slate-900">{pet.name}</p>
                <p className="text-[11px] text-slate-500">เจ้าของ: {pet.ownerName}</p>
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
  const [searchQuery, setSearchQuery] = useState("");
  const [linkFilter, setLinkFilter] = useState<"ทั้งหมด" | "ยังไม่ผูก" | "ผูกแล้ว">("ทั้งหมด");

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch: refetchReceipts,
  } = useQuery({
    queryKey: ["loyverseReceipts"],
    queryFn: fetchReceipts,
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
      ownerId: p.ownerId || "",
      ownerName: directory.ownersMap.get(p.ownerId)?.name || "ไม่ระบุ",
    }));
  }, [directory]);

  const receipts = data?.receipts || [];
  const totalRevenue = data?.totalRevenue || 0;

  const { linkedCount, unlinkedCount } = useMemo(() => {
    if (!linkedReceipts) return { linkedCount: 0, unlinkedCount: receipts.length };
    let linked = 0;
    for (const r of receipts) {
      if (linkedReceipts[r.receipt_number]) linked++;
    }
    return { linkedCount: linked, unlinkedCount: receipts.length - linked };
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

  const handleLinkPet = async (receipt: any, petId: string) => {
    if (!petId) return;
    try {
      const pet = petsList.find((p) => p.id === petId);
      if (!pet) return;
      await setDoc(doc(db, "linked_receipts", receipt.receipt_number), {
        receipt_number: receipt.receipt_number,
        petId: pet.id,
        petName: pet.name,
        ownerId: pet.ownerId || "",
        ownerName: pet.ownerName || "",
        linkedAt: new Date().toISOString(),
        receipt_date: receipt.created_at || new Date().toISOString(),
        total_money: receipt.total_money,
        line_items: receipt.line_items || [],
      });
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

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ยอดขาย & รายการบิลวันนี้ (Loyverse)"
        subtitle="ตรวจสอบบิลจาก Loyverse POS และผูกประวัติการชำระเงินเข้ากับสัตว์เลี้ยง"
        actions={
          <>
            <button
              onClick={() => {
                refetchReceipts();
                refetchLinked();
              }}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-xs transition-colors disabled:opacity-60"
            >
              <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
              <span>รีเฟรชบิล</span>
            </button>
            <Link
              href="/pos"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
            >
              <ShoppingBag size={15} />
              <span>คิดเงิน (POS)</span>
            </Link>
          </>
        }
      >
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
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="รายรับรวมวันนี้"
            value={isLoading ? "..." : `฿${new Intl.NumberFormat("th-TH").format(totalRevenue)}`}
            subtitle="ยอดขายตั้งแต่ 00:00 น."
            icon={DollarSign}
            colorScheme="mint"
          />
          <StatCard
            title="จำนวนบิลทั้งหมด"
            value={isLoading ? "-" : `${receipts.length} บิล`}
            subtitle="จากระบบ Loyverse POS"
            icon={Receipt}
            colorScheme="blue"
            onClick={() => setLinkFilter("ทั้งหมด")}
          />
          <StatCard
            title="ผูกประวัติสัตว์แล้ว"
            value={isLoading ? "-" : `${linkedCount} บิล`}
            subtitle="เชื่อมกับแฟ้มประวัติแล้ว"
            icon={CheckCircle2}
            colorScheme="purple"
            onClick={() => setLinkFilter(linkFilter === "ผูกแล้ว" ? "ทั้งหมด" : "ผูกแล้ว")}
          />
          <StatCard
            title="รอผูกประวัติ"
            value={isLoading ? "-" : `${unlinkedCount} บิล`}
            subtitle="ยังไม่ได้ระบุสัตว์เลี้ยง"
            icon={AlertCircle}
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
          <>
            {/* Desktop Table */}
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
                    const paymentNames = Array.isArray(receipt.payments)
                      ? receipt.payments.map((p: any) => p.name).filter(Boolean).join(", ")
                      : "-";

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
                            {paymentNames || "-"}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="text-sm font-bold text-mint-700 tabular-nums">
                            ฿{new Intl.NumberFormat("th-TH").format(receipt.total_money)}
                          </span>
                        </td>

                        <td className="py-3.5 px-5">
                          {linkedData ? (
                            <div className="flex items-center justify-between gap-2 bg-blue-50/70 px-3 py-2 rounded-xl border border-blue-100">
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
                              <button
                                onClick={() => handleUnlinkPet(receipt.receipt_number)}
                                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold bg-white text-blue-600 px-2.5 py-1 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
                              >
                                <Edit3 size={12} /> แก้ไข
                              </button>
                            </div>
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

            {/* Mobile Cards */}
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

                    <div className="py-2 border-y border-slate-100">
                      {linkedData ? (
                        <div className="flex justify-between items-center bg-blue-50/70 px-3 py-2 rounded-xl border border-blue-100 gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-blue-900 truncate">
                              น้อง: {linkedData.petName}
                            </p>
                            <p className="text-[11px] text-blue-600 truncate">
                              เจ้าของ: {linkedData.ownerName || "ไม่ระบุ"}
                            </p>
                          </div>
                          <button
                            onClick={() => handleUnlinkPet(receipt.receipt_number)}
                            className="shrink-0 text-xs font-semibold bg-white text-blue-600 px-2.5 py-1 rounded-lg border border-blue-200"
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

                    {receipt.line_items && receipt.line_items.length > 0 && (
                      <div className="bg-slate-50/70 rounded-xl p-2.5 space-y-1">
                        {receipt.line_items.map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between text-xs gap-2">
                            <span className="text-slate-700 flex items-center gap-1 truncate">
                              <ShoppingBag size={12} className="text-slate-400 shrink-0" />
                              {item.item_name} x{item.quantity}
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                              ฿{new Intl.NumberFormat("th-TH").format(item.total_money)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-14 text-center">
            <Receipt size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">
              ไม่พบรายการบิลในเงื่อนไขที่เลือก
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
