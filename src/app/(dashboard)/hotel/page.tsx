"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Home,
  Calendar,
  X,
  Phone,
  LogOut,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Clock,
  ClipboardList,
  HeartPulse,
  ShoppingCart,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, getDocs, query, orderBy, doc, updateDoc } from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { StatCard } from "@/components/ui/StatCard";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const fetchRawBookings = async () => {
  const snap = await getDocs(query(collection(db, "hotel_bookings"), orderBy("createdAt", "desc")));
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

export default function HotelPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("เช็คอินแล้ว");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [checkoutModalData, setCheckoutModalData] = useState<any>(null);
  const [totalCost, setTotalCost] = useState("");
  const [actualCheckOut, setActualCheckOut] = useState(getLocalDate());
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const todayStr = useMemo(() => getLocalDate(), []);

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: rawBookings, isLoading, refetch } = useQuery({
    queryKey: ["hotelCats"],
    queryFn: fetchRawBookings,
  });

  const cats = useMemo(() => {
    if (!rawBookings) return [];
    return rawBookings.map((data: any) => {
      const pet = directory?.petsMap.get(data.petId);
      const owner = pet ? directory?.ownersMap.get(pet.ownerId) : undefined;
      const checkIn = data.checkIn || "-";
      const checkOut = data.checkOut || "-";
      const actualOut = data.actualCheckOut || null;
      const days = calculateDays(checkIn, actualOut || checkOut);

      return {
        id: data.id,
        petId: data.petId || "",
        petName: pet?.name || "ไม่ทราบชื่อสัตว์",
        petImageUrl: pet?.imageUrl || pet?.photoUrl || null,
        owner: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerId: owner?.id || null,
        room: data.roomNumber || "-",
        checkIn,
        checkOut,
        actualCheckOut: actualOut,
        days,
        totalCost: data.totalCost || null,
        status: data.status || "เช็คอินแล้ว",
        receiptNumber: data.receiptNumber || "",
        isDueToday: (data.status || "เช็คอินแล้ว") === "เช็คอินแล้ว" && checkOut === todayStr,
        isAdmitLinked: Boolean(data.isAdmitLinked || data.admitId),
      };
    });
  }, [rawBookings, directory, todayStr]);

  const stats = useMemo(() => {
    let checkedIn = 0;
    let dueToday = 0;
    let checkedOut = 0;
    for (const c of cats) {
      if (c.status === "เช็คอินแล้ว") checkedIn++;
      else checkedOut++;
      if (c.isDueToday) dueToday++;
    }
    return { checkedIn, dueToday, checkedOut, total: cats.length };
  }, [cats]);

  const filteredCats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cats.filter((cat) => {
      if (statusFilter !== "ทั้งหมด" && cat.status !== statusFilter) return false;
      if (!q) return true;
      return (
        cat.petName.toLowerCase().includes(q) ||
        cat.owner.toLowerCase().includes(q) ||
        cat.ownerPhone.toLowerCase().includes(q) ||
        cat.room.toLowerCase().includes(q)
      );
    });
  }, [cats, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredCats.length / itemsPerPage));
  const paginated = filteredCats.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      setOpenDropdownId(null);
      await updateDoc(doc(db, "hotel_bookings", id), { status: newStatus });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการอัปเดตสถานะ");
    }
  };

  const handleCheckoutSubmit = async () => {
    if (!checkoutModalData) return;
    try {
      await updateDoc(doc(db, "hotel_bookings", checkoutModalData.id), {
        status: "เช็คเอาท์แล้ว",
        actualCheckOut,
        totalCost: totalCost || "0",
      });
      setCheckoutModalData(null);
      setTotalCost("");
      setActualCheckOut(getLocalDate());
      refetch();
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึก Check-out");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="โรงแรมแมว (Cat Hotel)"
        subtitle="จัดการห้องพัก การเช็คอิน–เช็คเอาท์ และข้อมูลติดต่อเจ้าของ"
        actions={
          <Link
            href="/hotel/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>รับเข้าพักใหม่</span>
          </Link>
        }
      >
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ค้นหาชื่อแมว, เจ้าของ, เบอร์โทร หรือหมายเลขห้อง..."
            className="flex-1 max-w-xl"
          />
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            {["เช็คอินแล้ว", "เช็คเอาท์แล้ว", "ทั้งหมด"].map((st) => (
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
            title="กำลังเข้าพักอยู่"
            value={isLoading ? "-" : `${stats.checkedIn} ห้อง`}
            subtitle="สถานะเช็คอินแล้ว"
            icon={Home}
            colorScheme="orange"
            onClick={() => setStatusFilter("เช็คอินแล้ว")}
          />
          <StatCard
            title="กำหนดเช็คเอาท์วันนี้"
            value={isLoading ? "-" : stats.dueToday}
            subtitle="ครบกำหนดรับกลับวันนี้"
            icon={Clock}
            colorScheme="red"
            onClick={() => setStatusFilter("เช็คอินแล้ว")}
          />
          <StatCard
            title="เช็คเอาท์แล้ว"
            value={isLoading ? "-" : stats.checkedOut}
            subtitle="ประวัติการเข้าพักที่ผ่านมา"
            icon={CheckCircle2}
            colorScheme="mint"
            onClick={() => setStatusFilter("เช็คเอาท์แล้ว")}
          />
          <StatCard
            title="รายการทั้งหมด"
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
                    <th className="py-3 px-5">ห้องพัก</th>
                    <th className="py-3 px-4">น้องแมว & เจ้าของ</th>
                    <th className="py-3 px-4">เบอร์โทรเจ้าของ</th>
                    <th className="py-3 px-4">ระยะเวลาเข้าพัก</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-5 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
                            <Home size={13} /> ห้อง {cat.room}
                          </span>
                          {cat.isAdmitLinked && (
                            <Link
                              href="/admit"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200/80 transition-colors"
                            >
                              <HeartPulse size={11} /> เคส Admit
                            </Link>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {cat.petImageUrl ? (
                            <img
                              src={cat.petImageUrl}
                              alt={cat.petName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center text-sm shrink-0">
                              🐱
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/hotel/${cat.id}`}
                              className="font-semibold text-slate-900 hover:text-orange-600 truncate block"
                            >
                              {cat.petName}
                            </Link>
                            <p className="text-xs text-slate-500 truncate">{cat.owner}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {cat.ownerPhone ? (
                          <a
                            href={`tel:${cat.ownerPhone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 hover:bg-mint-600 hover:text-white border border-mint-200/80 transition-colors tabular-nums"
                          >
                            <Phone size={13} /> {cat.ownerPhone}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">ไม่มีเบอร์โทร</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800 tabular-nums">
                          <Calendar size={13} className="text-slate-400" />
                          <span>
                            {cat.checkIn} → {cat.actualCheckOut || cat.checkOut}
                          </span>
                          {cat.isDueToday && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-100 text-red-700 rounded">
                              ออกวันนี้
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {cat.days > 0 ? `รวม ${cat.days} วัน` : "-"}
                          {cat.totalCost ? ` • ฿${Number(cat.totalCost).toLocaleString()}` : ""}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 relative whitespace-nowrap">
                        <button
                          onClick={() =>
                            setOpenDropdownId(openDropdownId === cat.id ? null : cat.id)
                          }
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            cat.status === "เช็คอินแล้ว"
                              ? "bg-mint-50 text-mint-700 border-mint-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {cat.status}
                        </button>

                        {openDropdownId === cat.id && (
                          <div className="absolute left-4 top-12 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden w-36">
                            <button
                              onClick={() => handleUpdateStatus(cat.id, "เช็คอินแล้ว")}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-mint-700 hover:bg-slate-50"
                            >
                              เช็คอินแล้ว
                            </button>
                            <button
                              onClick={() => {
                                setOpenDropdownId(null);
                                setCheckoutModalData(cat);
                                setActualCheckOut(getLocalDate());
                                setTotalCost("");
                              }}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100"
                            >
                              ทำเรื่องเช็คเอาท์
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {cat.petId && !cat.receiptNumber && (
                            <Link
                              href={`/pos?petId=${cat.petId}&hotelId=${cat.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <ShoppingCart size={13} /> คิดเงิน
                            </Link>
                          )}
                          {cat.receiptNumber && (
                            <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200">
                              จ่ายแล้ว #{cat.receiptNumber}
                            </span>
                          )}
                          {cat.status === "เช็คอินแล้ว" && (
                            <button
                              onClick={() => {
                                setCheckoutModalData(cat);
                                setActualCheckOut(getLocalDate());
                                setTotalCost("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-600 hover:text-white transition-colors"
                            >
                              <LogOut size={13} /> เช็คเอาท์
                            </button>
                          )}
                          <Link
                            href={`/hotel/${cat.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-800 hover:text-white transition-colors"
                          >
                            รายละเอียด <ChevronRight size={13} />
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
              {paginated.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5 relative"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-orange-50 text-orange-700 rounded">
                          ห้อง {cat.room}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 truncate">{cat.petName}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">เจ้าของ: {cat.owner}</p>
                      {cat.ownerPhone && (
                        <a
                          href={`tel:${cat.ownerPhone}`}
                          className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200/80 tabular-nums"
                        >
                          <Phone size={12} /> {cat.ownerPhone}
                        </a>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        cat.status === "เช็คอินแล้ว"
                          ? "bg-mint-50 text-mint-700 border-mint-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {cat.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="tabular-nums">
                      {cat.checkIn} → {cat.actualCheckOut || cat.checkOut}
                    </span>
                    <div className="flex items-center gap-2">
                      {cat.petId && !cat.receiptNumber && (
                        <Link
                          href={`/pos?petId=${cat.petId}&hotelId=${cat.id}`}
                          className="font-semibold text-blue-600"
                        >
                          คิดเงิน
                        </Link>
                      )}
                      {cat.receiptNumber && (
                        <span className="font-semibold text-emerald-700">
                          จ่ายแล้ว #{cat.receiptNumber}
                        </span>
                      )}
                      {cat.status === "เช็คอินแล้ว" && (
                        <button
                          onClick={() => {
                            setCheckoutModalData(cat);
                            setActualCheckOut(getLocalDate());
                            setTotalCost("");
                          }}
                          className="font-semibold text-orange-600"
                        >
                          เช็คเอาท์
                        </button>
                      )}
                      <Link href={`/hotel/${cat.id}`} className="font-semibold text-slate-700">
                        รายละเอียด
                      </Link>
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
                  {Math.min(currentPage * itemsPerPage, filteredCats.length)} จาก{" "}
                  <strong className="text-slate-900">{filteredCats.length}</strong> รายการ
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
            <Home size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบรายการโรงแรมแมวในเงื่อนไขที่เลือก</p>
          </div>
        )}
      </div>

      {/* Check-out Modal */}
      {checkoutModalData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">ทำเรื่องเช็คเอาท์ (Check-out)</h3>
              <button
                onClick={() => setCheckoutModalData(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-orange-50/70 p-3.5 rounded-xl border border-orange-100 space-y-1 text-xs">
              <p className="font-bold text-slate-900 text-sm">
                {checkoutModalData.petName} (ห้อง {checkoutModalData.room})
              </p>
              <p className="text-slate-600">เจ้าของ: {checkoutModalData.owner}</p>
              <p className="text-slate-600">
                เข้าพัก: {checkoutModalData.checkIn} • รวม{" "}
                <strong>{calculateDays(checkoutModalData.checkIn, actualCheckOut)} วัน</strong>
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  วันที่เช็คเอาท์จริง
                </label>
                <input
                  type="date"
                  value={actualCheckOut}
                  onChange={(e) => setActualCheckOut(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ค่าบริการรวม (บาท)
                </label>
                <input
                  type="number"
                  value={totalCost}
                  onChange={(e) => setTotalCost(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setCheckoutModalData(null)}
                className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleCheckoutSubmit}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl shadow-sm"
              >
                ยืนยันเช็คเอาท์
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
