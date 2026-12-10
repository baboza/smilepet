"use client";

import { useState, useMemo, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, doc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  Bluetooth,
  CheckCircle2,
  Search,
  ChevronDown,
  X,
  RefreshCw,
  CreditCard,
  Banknote,
  Receipt,
  Syringe,
  BugOff,
  AlertTriangle,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import {
  fetchClinicSettings,
  fetchCoreDirectory,
  fetchPetPreventionAlerts,
  QUERY_KEYS,
} from "@/lib/queries";

interface CatalogItem {
  item_id: string;
  variant_id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
}

interface CartItem extends CatalogItem {
  quantity: number;
}

interface CompletedReceipt {
  receiptNumber: string;
  createdAt: string;
  items: CartItem[];
  total: number;
  receivedCash: number;
  change: number;
  paymentName: string;
  petName?: string;
  ownerName?: string;
  note?: string;
}

const fetchCatalog = async () => {
  const res = await fetch("/api/loyverse/catalog");
  if (!res.ok) throw new Error("ไม่สามารถโหลดรายการสินค้าจาก Loyverse ได้");
  return res.json();
};

function PosContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialPetId = searchParams.get("petId") || "";
  const initialGroomingId = searchParams.get("groomingId") || "";
  const initialOpdId = searchParams.get("opdId") || "";
  const initialHotelId = searchParams.get("hotelId") || "";
  const initialAdmitId = searchParams.get("admitId") || "";
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ทั้งหมด");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState("");
  const [receivedCash, setReceivedCash] = useState("");
  const [receiptNote, setReceiptNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<CompletedReceipt | null>(null);

  // Optional Pet Link (auto-filled if navigated from /opd/new or /patients/[id])
  const [selectedPetId, setSelectedPetId] = useState(initialPetId);
  const [petSearch, setPetSearch] = useState("");
  const [isPetDropdownOpen, setIsPetDropdownOpen] = useState(false);
  const petDropdownRef = useRef<HTMLDivElement>(null);

  const { data: clinic } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    staleTime: 10 * 60 * 1000,
  });

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const { data: preventionAlerts } = useQuery({
    queryKey: QUERY_KEYS.petPreventionAlerts,
    queryFn: fetchPetPreventionAlerts,
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: catalog,
    isLoading: catalogLoading,
    isError: catalogError,
    isFetching: catalogFetching,
    refetch: refetchCatalog,
  } = useQuery({
    queryKey: ["loyverse-catalog"],
    queryFn: fetchCatalog,
    staleTime: 5 * 60 * 1000,
  });

  // Auto-select first payment type once loaded
  useEffect(() => {
    if (catalog?.paymentTypes?.length > 0 && !selectedPaymentId) {
      setSelectedPaymentId(catalog.paymentTypes[0].id);
    }
  }, [catalog, selectedPaymentId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (petDropdownRef.current && !petDropdownRef.current.contains(e.target as Node)) {
        setIsPetDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const petsList = useMemo(() => {
    if (!directory) return [];
    return directory.pets.map((p) => {
      const owner = directory.ownersMap.get(p.ownerId);
      return {
        id: p.id,
        name: p.name,
        species: p.species || "-",
        breed: p.breed || "",
        status: p.status || "มีชีวิต",
        imageUrl: p.imageUrl || p.photoUrl || null,
        ownerId: p.ownerId || "",
        ownerName: owner?.name || "ไม่ระบุ",
        ownerPhone: owner?.phone || "",
      };
    });
  }, [directory]);

  const selectedPet = petsList.find((p) => p.id === selectedPetId);

  const filteredPets = useMemo(() => {
    const q = petSearch.trim().toLowerCase();
    if (!q) return petsList.slice(0, 30);
    return petsList
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.breed.toLowerCase().includes(q) ||
          p.ownerName.toLowerCase().includes(q) ||
          p.ownerPhone.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [petsList, petSearch]);

  const categories = useMemo(() => {
    const names = new Set<string>();
    (catalog?.items || []).forEach((it: CatalogItem) => names.add(it.category));
    return ["ทั้งหมด", ...Array.from(names).sort((a, b) => a.localeCompare(b, "th"))];
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const items: CatalogItem[] = catalog?.items || [];
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCategory !== "ทั้งหมด" && it.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, selectedCategory]);

  const addToCart = (item: CatalogItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.variant_id === item.variant_id);
      if (existing) {
        return prev.map((c) =>
          c.variant_id === item.variant_id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.variant_id === variantId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const updatePrice = (variantId: string, newPrice: number) => {
    setCart((prev) =>
      prev.map((c) =>
        c.variant_id === variantId ? { ...c, price: isNaN(newPrice) ? 0 : Math.max(0, newPrice) } : c
      )
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((c) => c.variant_id !== variantId));
  };

  const totalAmount = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const selectedPaymentObj = (catalog?.paymentTypes || []).find(
    (p: any) => p.id === selectedPaymentId
  );
  const isCashPayment =
    selectedPaymentObj?.type === "CASH" ||
    String(selectedPaymentObj?.name || "").includes("เงินสด") ||
    String(selectedPaymentObj?.name || "").toLowerCase().includes("cash");

  const receivedCashNum = Number(receivedCash) || 0;
  const changeAmount = isCashPayment && receivedCashNum > totalAmount ? receivedCashNum - totalAmount : 0;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const storeId = catalog?.stores?.[0]?.id;
    if (!storeId) {
      alert("ไม่พบข้อมูลสาขา (store_id) จาก Loyverse");
      return;
    }
    if (!selectedPaymentId) {
      alert("กรุณาเลือกช่องทางชำระเงิน");
      return;
    }

    setIsSubmitting(true);
    try {
      const noteText = [
        selectedPet ? `สัตว์เลี้ยง: ${selectedPet.name} (${selectedPet.ownerName})` : "",
        receiptNote.trim(),
      ]
        .filter(Boolean)
        .join(" | ");

      const res = await fetch("/api/loyverse/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store_id: storeId,
          payment_type_id: selectedPaymentId,
          total_amount: totalAmount,
          note: noteText || undefined,
          line_items: cart.map((item) => ({
            variant_id: item.variant_id,
            quantity: item.quantity,
            price: item.price,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถบันทึกบิลลง Loyverse ได้");
      }

      const createdReceipt = data.receipt;
      const receiptNumber = createdReceipt?.receipt_number || `POS-${Date.now()}`;
      const nowIso = createdReceipt?.created_at || new Date().toISOString();

      // Auto-link to pet in Firestore if selected
      if (selectedPet) {
        const bkkToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(
          new Date(nowIso)
        );
        let resolvedGroomingId = initialGroomingId;
        let resolvedOpdId = initialOpdId;
        let resolvedHotelId = initialHotelId;
        let resolvedVaccineId = searchParams.get("vaccineId") || "";
        let resolvedParasiteId = searchParams.get("parasiteId") || "";

        if (
          !resolvedGroomingId ||
          !resolvedOpdId ||
          !resolvedHotelId ||
          !resolvedVaccineId ||
          !resolvedParasiteId
        ) {
          const [groomSnap, opdSnap, hotelSnap, vacSnap, paraSnap] = await Promise.all([
            !resolvedGroomingId
              ? getDocs(query(collection(db, "grooming_queues"), where("petId", "==", selectedPet.id)))
              : Promise.resolve(null),
            !resolvedOpdId
              ? getDocs(query(collection(db, "opd_records"), where("petId", "==", selectedPet.id)))
              : Promise.resolve(null),
            !resolvedHotelId
              ? getDocs(query(collection(db, "hotel_bookings"), where("petId", "==", selectedPet.id)))
              : Promise.resolve(null),
            !resolvedVaccineId
              ? getDocs(query(collection(db, "vaccinations"), where("petId", "==", selectedPet.id)))
              : Promise.resolve(null),
            !resolvedParasiteId
              ? getDocs(query(collection(db, "parasite_preventions"), where("petId", "==", selectedPet.id)))
              : Promise.resolve(null),
          ]);

          if (groomSnap) {
            const matchG = groomSnap.docs.find((d) => {
              const g = d.data();
              if (g.receiptNumber) return false;
              const gDate =
                g.bookingDate ||
                (g.createdAt
                  ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(
                      new Date(g.createdAt)
                    )
                  : "");
              return gDate === bkkToday;
            });
            if (matchG) resolvedGroomingId = matchG.id;
          }

          if (opdSnap) {
            const matchO = opdSnap.docs.find((d) => {
              const o = d.data();
              if (o.receiptNumber) return false;
              const oDate =
                o.date ||
                (o.createdAt
                  ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(
                      new Date(o.createdAt)
                    )
                  : "");
              return oDate === bkkToday;
            });
            if (matchO) resolvedOpdId = matchO.id;
          }

          if (hotelSnap) {
            const matchH = hotelSnap.docs.find((d) => {
              const h = d.data();
              if (h.receiptNumber) return false;
              return h.status === "เช็คอินแล้ว" || h.checkOut === bkkToday || h.checkIn === bkkToday;
            });
            if (matchH) resolvedHotelId = matchH.id;
          }

          if (vacSnap) {
            const matchV = vacSnap.docs.find((d) => {
              const v = d.data();
              if (v.receiptNumber) return false;
              return v.date === bkkToday;
            });
            if (matchV) resolvedVaccineId = matchV.id;
          }

          if (paraSnap) {
            const matchP = paraSnap.docs.find((d) => {
              const p = d.data();
              if (p.receiptNumber) return false;
              return p.date === bkkToday;
            });
            if (matchP) resolvedParasiteId = matchP.id;
          }
        }

        await setDoc(doc(db, "linked_receipts", receiptNumber), {
          receipt_number: receiptNumber,
          petId: selectedPet.id,
          petName: selectedPet.name,
          ownerId: selectedPet.ownerId,
          ownerName: selectedPet.ownerName,
          linkedAt: nowIso,
          receipt_date: nowIso,
          total_money: totalAmount,
          ...(resolvedGroomingId ? { groomingQueueId: resolvedGroomingId } : {}),
          ...(resolvedOpdId ? { opdRecordId: resolvedOpdId } : {}),
          ...(resolvedHotelId ? { hotelBookingId: resolvedHotelId } : {}),
          ...(resolvedVaccineId ? { vaccineRecordId: resolvedVaccineId } : {}),
          ...(resolvedParasiteId ? { parasiteRecordId: resolvedParasiteId } : {}),
          ...(initialAdmitId ? { admitRecordId: initialAdmitId } : {}),
          line_items: cart.map((it) => ({
            item_name: it.name,
            quantity: it.quantity,
            total_money: it.price * it.quantity,
          })),
        });
        if (resolvedGroomingId) {
          await updateDoc(doc(db, "grooming_queues", resolvedGroomingId), {
            receiptNumber,
            paid: true,
          });
          queryClient.invalidateQueries({ queryKey: ["groomingQueues"] });
        }
        if (resolvedOpdId) {
          await updateDoc(doc(db, "opd_records", resolvedOpdId), {
            receiptNumber,
          });
          queryClient.invalidateQueries({ queryKey: ["opdRecords"] });
        }
        if (resolvedHotelId) {
          await updateDoc(doc(db, "hotel_bookings", resolvedHotelId), {
            receiptNumber,
            paid: true,
          });
          queryClient.invalidateQueries({ queryKey: ["hotelBookings"] });
        }
        if (resolvedVaccineId) {
          await updateDoc(doc(db, "vaccinations", resolvedVaccineId), {
            receiptNumber,
          });
        }
        if (resolvedParasiteId) {
          await updateDoc(doc(db, "parasite_preventions", resolvedParasiteId), {
            receiptNumber,
          });
        }
        if (initialAdmitId) {
          await updateDoc(doc(db, "admit_records", initialAdmitId), {
            receiptNumber,
          });
          queryClient.invalidateQueries({ queryKey: ["admitRecords"] });
        }
      }

      // Refresh sales & dashboard caches
      queryClient.invalidateQueries({ queryKey: ["loyverseReceipts"] });
      queryClient.invalidateQueries({ queryKey: ["linkedReceipts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-loyverse-today"] });

      setCompletedReceipt({
        receiptNumber,
        createdAt: nowIso,
        items: [...cart],
        total: totalAmount,
        receivedCash: isCashPayment ? receivedCashNum || totalAmount : totalAmount,
        change: changeAmount,
        paymentName: selectedPaymentObj?.name || "เงินสด",
        petName: selectedPet?.name,
        ownerName: selectedPet?.ownerName,
        note: receiptNote.trim(),
      });

      // Clear cart for next customer
      setCart([]);
      setReceivedCash("");
      setReceiptNote("");
      setSelectedPetId("");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "เกิดข้อผิดพลาดในการคิดเงิน");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Standard Browser Print (scoped to 58mm thermal paper so A4 forms are unaffected)
  const handleBrowserPrint58mm = () => {
    document.body.classList.add("print-receipt-58mm");
    const cleanup = () => {
      document.body.classList.remove("print-receipt-58mm");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 2000);
  };

  // Android Bluetooth Xprinter direct print via RawBT app (base64 UTF-8 text)
  const handleRawBtPrint58mm = () => {
    if (!completedReceipt) return;
    const line = "--------------------------------"; // 32 chars for 58mm paper
    const clinicName = clinic?.clinicName || "SmilePet Clinic";
    const clinicPhone = clinic?.phone ? `โทร: ${clinic.phone}` : "";
    const dateText = new Date(completedReceipt.createdAt).toLocaleString("th-TH", {
      dateStyle: "short",
      timeStyle: "short",
    });

    const lines: string[] = [
      clinicName,
      ...(clinicPhone ? [clinicPhone] : []),
      line,
      `ใบเสร็จ #${completedReceipt.receiptNumber}`,
      `วันที่: ${dateText}`,
      ...(completedReceipt.petName
        ? [`ผู้ป่วย: ${completedReceipt.petName}`, `เจ้าของ: ${completedReceipt.ownerName || "-"}`]
        : []),
      line,
      ...completedReceipt.items.flatMap((it) => [
        it.name,
        `  ${it.quantity} x ${it.price.toLocaleString()} = ${(it.quantity * it.price).toLocaleString()} บ.`,
      ]),
      line,
      `ยอดรวมสุทธิ: ${completedReceipt.total.toLocaleString()} บาท`,
      `ชำระโดย: ${completedReceipt.paymentName}`,
      ...(completedReceipt.change > 0
        ? [
            `รับเงิน: ${completedReceipt.receivedCash.toLocaleString()} บาท`,
            `เงินทอน: ${completedReceipt.change.toLocaleString()} บาท`,
          ]
        : []),
      line,
      "ขอบคุณที่ใช้บริการครับ",
      "\n\n\n",
    ];

    const textPayload = lines.join("\n");
    const encoded = btoa(unescape(encodeURIComponent(textPayload)));
    window.location.href = `rawbt:base64,${encoded}`;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="คิดเงิน (POS & พิมพ์ใบเสร็จ 58mm)"
        subtitle="ดึงสินค้าจาก Loyverse คิดเงิน ส่งบิลเข้า Loyverse และสั่งพิมพ์ออกเครื่องพิมพ์ 58 มม."
        actions={
          <button
            onClick={() => refetchCatalog()}
            disabled={catalogFetching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
          >
            <RefreshCw size={14} className={catalogFetching ? "animate-spin" : ""} />
            <span>ซิงก์สินค้า Loyverse</span>
          </button>
        }
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Loyverse Catalog (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="ค้นหาชื่อสินค้า, ค่ายา, ค่าบริการ หรือ SKU..."
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      selectedCategory === cat
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {catalogLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="h-24 rounded-xl bg-white border border-slate-200/80 animate-pulse" />
                ))}
              </div>
            ) : catalogError ? (
              <div className="bg-white rounded-2xl border border-red-200 p-8 text-center">
                <p className="text-sm font-semibold text-red-600">
                  ไม่สามารถเชื่อมต่อรายการสินค้าจาก Loyverse ได้
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  กรุณาตรวจสอบ LOYVERSE_ACCESS_TOKEN หรือลองกดซิงก์สินค้าอีกครั้ง
                </p>
              </div>
            ) : filteredItems.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredItems.map((item) => {
                  const inCart = cart.find((c) => c.variant_id === item.variant_id);
                  return (
                    <button
                      key={item.variant_id}
                      type="button"
                      onClick={() => addToCart(item)}
                      className={`relative text-left p-3.5 rounded-xl border transition-all active:scale-[0.98] flex flex-col justify-between min-h-[96px] ${
                        inCart
                          ? "bg-mint-50/70 border-mint-400 ring-1 ring-mint-400"
                          : "bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-xs"
                      }`}
                    >
                      {inCart && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-mint-600 text-white text-xs font-bold flex items-center justify-center shadow-sm tabular-nums">
                          {inCart.quantity}
                        </span>
                      )}
                      <div>
                        <span className="text-[10px] font-semibold text-slate-400 uppercase">
                          {item.category}
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 mt-0.5 leading-snug">
                          {item.name}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-mint-700 mt-2 tabular-nums">
                        ฿{item.price.toLocaleString()}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 py-14 text-center">
                <Receipt size={32} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-600">ไม่พบรายการสินค้าที่ค้นหา</p>
              </div>
            )}
          </div>

          {/* RIGHT: Checkout Cart Panel (5 cols) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
              {/* Cart Header */}
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart size={17} className="text-mint-600" />
                  <h2 className="text-sm font-bold text-slate-900">รายการคิดเงิน</h2>
                  <span className="px-2 py-0.5 text-xs font-bold bg-slate-100 text-slate-700 rounded-full tabular-nums">
                    {cart.reduce((s, i) => s + i.quantity, 0)}
                  </span>
                </div>
                {cart.length > 0 && (
                  <button
                    onClick={() => setCart([])}
                    className="text-xs font-semibold text-red-500 hover:text-red-700"
                  >
                    ล้างตะกร้า
                  </button>
                )}
              </div>

              <div className="p-4 space-y-4">
                {/* Optional Pet Link Selector */}
                <div className="relative" ref={petDropdownRef}>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    ผูกประวัติสัตว์เลี้ยง (ไม่บังคับ — จะพิมพ์ชื่อน้องบนใบเสร็จด้วย)
                  </label>
                  {selectedPet ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2.5 bg-blue-50/70 border border-blue-200 rounded-xl px-3 py-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {selectedPet.imageUrl ? (
                            <img
                              src={selectedPet.imageUrl}
                              alt={selectedPet.name}
                              className="w-9 h-9 rounded-full object-cover border border-blue-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-white text-blue-600 border border-blue-200 flex items-center justify-center text-sm shrink-0">
                              {selectedPet.species === "แมว" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-blue-900 truncate">
                              น้อง: {selectedPet.name} ({selectedPet.species}
                              {selectedPet.breed ? ` • ${selectedPet.breed}` : ""})
                            </p>
                            <p className="text-[11px] text-blue-600 truncate">
                              เจ้าของ: {selectedPet.ownerName}
                              {selectedPet.ownerPhone ? ` • ${selectedPet.ownerPhone}` : ""}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedPetId("")}
                          className="p-1 text-blue-500 hover:bg-blue-100 rounded-lg shrink-0"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      {/* Cross-Sell Alert when Pet is Due/Overdue for Vaccine or Parasite */}
                      {selectedPet.status !== "เสียชีวิตแล้ว" &&
                        preventionAlerts?.get(selectedPet.id) && (
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 space-y-1.5">
                            <p className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                              <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                              ชวนลูกค้าพ่วงรายการป้องกันได้!
                            </p>
                            {preventionAlerts.get(selectedPet.id)?.vaccine && (
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-amber-800 inline-flex items-center gap-1 truncate">
                                  <Syringe size={11} className="shrink-0" />
                                  {preventionAlerts.get(selectedPet.id)!.vaccine!.diffDays > 0
                                    ? `ขาดวัคซีน ${preventionAlerts.get(selectedPet.id)!.vaccine!.diffDays} วัน`
                                    : "ถึงนัดวัคซีน"}
                                  {" "}({preventionAlerts.get(selectedPet.id)!.vaccine!.label})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCategory("ทั้งหมด");
                                    setSearchQuery("วัคซีน");
                                  }}
                                  className="shrink-0 px-2 py-0.5 rounded bg-white text-amber-800 font-bold border border-amber-300 hover:bg-amber-100"
                                >
                                  หาวัคซีน
                                </button>
                              </div>
                            )}
                            {preventionAlerts.get(selectedPet.id)?.parasite && (
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-teal-800 inline-flex items-center gap-1 truncate">
                                  <BugOff size={11} className="shrink-0" />
                                  {preventionAlerts.get(selectedPet.id)!.parasite!.diffDays > 0
                                    ? `ขาดปรสิต ${preventionAlerts.get(selectedPet.id)!.parasite!.diffDays} วัน`
                                    : "ถึงนัดปรสิต"}
                                  {" "}({preventionAlerts.get(selectedPet.id)!.parasite!.label})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCategory("ทั้งหมด");
                                    setSearchQuery("เห็บ");
                                  }}
                                  className="shrink-0 px-2 py-0.5 rounded bg-white text-teal-800 font-bold border border-teal-300 hover:bg-teal-50"
                                >
                                  หาปรสิต
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  ) : (
                    <div>
                      <div
                        className="flex items-center justify-between px-3 py-2 border border-slate-200 rounded-xl bg-slate-50/70 cursor-text"
                        onClick={() => setIsPetDropdownOpen(true)}
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Search size={14} className="text-slate-400 shrink-0" />
                          <input
                            type="text"
                            placeholder="ค้นหาชื่อสัตว์, เจ้าของ หรือเบอร์โทร..."
                            value={petSearch}
                            onChange={(e) => {
                              setPetSearch(e.target.value);
                              setIsPetDropdownOpen(true);
                            }}
                            onFocus={() => setIsPetDropdownOpen(true)}
                            className="w-full text-xs bg-transparent outline-none text-slate-900 placeholder-slate-400"
                          />
                        </div>
                        <ChevronDown size={14} className="text-slate-400 shrink-0" />
                      </div>
                      {isPetDropdownOpen && (
                        <div className="absolute z-40 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto">
                          {filteredPets.length > 0 ? (
                            filteredPets.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setSelectedPetId(p.id);
                                  setIsPetDropdownOpen(false);
                                  setPetSearch("");
                                }}
                                className="w-full text-left px-3 py-2 border-b last:border-b-0 border-slate-100 hover:bg-mint-50/60 flex items-center gap-2.5"
                              >
                                {p.imageUrl ? (
                                  <img
                                    src={p.imageUrl}
                                    alt={p.name}
                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm shrink-0">
                                    {p.species === "แมว" ? "🐱" : "🐶"}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {p.name}{" "}
                                    <span className="text-slate-400 font-normal">
                                      ({p.species}{p.breed ? ` • ${p.breed}` : ""})
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    เจ้าของ: {p.ownerName}
                                    {p.ownerPhone ? ` • ${p.ownerPhone}` : ""}
                                  </p>
                                </div>
                              </button>
                            ))
                          ) : (
                            <p className="p-3 text-xs text-slate-400 text-center">ไม่พบรายชื่อ</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Cart Items List */}
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
                  {cart.length > 0 ? (
                    cart.map((item) => (
                      <div key={item.variant_id} className="p-3 flex items-center gap-2.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[11px] text-slate-400">฿</span>
                            <input
                              type="number"
                              value={item.price}
                              onChange={(e) =>
                                updatePrice(item.variant_id, parseFloat(e.target.value))
                              }
                              className="w-20 px-1.5 py-0.5 text-xs font-semibold text-slate-800 border border-slate-200 rounded bg-slate-50 tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQty(item.variant_id, -1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.variant_id, 1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <div className="text-right w-16 shrink-0">
                          <p className="text-xs font-bold text-slate-900 tabular-nums">
                            ฿{(item.price * item.quantity).toLocaleString()}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variant_id)}
                          className="p-1 text-slate-300 hover:text-red-500"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="py-10 text-center text-xs text-slate-400">
                      แตะที่สินค้าด้านซ้ายเพื่อเพิ่มลงรายการคิดเงิน
                    </div>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    ช่องทางชำระเงิน (Loyverse)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(catalog?.paymentTypes || []).map((pt: any) => {
                      const active = selectedPaymentId === pt.id;
                      return (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => setSelectedPaymentId(pt.id)}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                            active
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {pt.type === "CASH" ? <Banknote size={14} /> : <CreditCard size={14} />}
                          <span className="truncate">{pt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cash Received & Change */}
                {isCashPayment && cart.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        รับเงินสด (บาท)
                      </label>
                      <input
                        type="number"
                        value={receivedCash}
                        onChange={(e) => setReceivedCash(e.target.value)}
                        placeholder={String(totalAmount)}
                        className="w-full px-2.5 py-1.5 text-sm font-bold text-slate-900 border border-slate-200 rounded-lg bg-white tabular-nums"
                      />
                    </div>
                    <div className="flex flex-col justify-center items-end">
                      <span className="text-[11px] font-semibold text-slate-500">เงินทอน</span>
                      <span className="text-lg font-bold text-mint-700 tabular-nums">
                        ฿{changeAmount.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}

                {/* Note */}
                <input
                  type="text"
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  placeholder="หมายเหตุท้ายบิล (ถ้ามี)..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white outline-none"
                />

                {/* Total & Submit */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-600">ยอดรวมสุทธิ</span>
                    <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      ฿{totalAmount.toLocaleString()}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCheckout}
                    disabled={cart.length === 0 || isSubmitting}
                    className="w-full py-3.5 rounded-xl bg-mint-600 hover:bg-mint-700 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? "กำลังส่งบิลเข้า Loyverse..." : "ชำระเงิน & บันทึกเข้า Loyverse"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Receipt Preview & 58mm Print Modal */}
      {completedReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-mint-700 font-bold text-sm">
                <CheckCircle2 size={18} />
                <span>บันทึกบิลเข้า Loyverse สำเร็จ!</span>
              </div>
              <button
                onClick={() => setCompletedReceipt(null)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* 58mm Thermal Receipt Preview (also the print target) */}
            <div className="p-5 bg-slate-100 flex justify-center max-h-[60vh] overflow-y-auto">
              <div
                id="thermal-receipt-58mm"
                className="w-[58mm] bg-white text-black p-3 shadow-md border border-slate-200 font-mono text-[11px] leading-snug"
              >
                <div className="text-center pb-2 border-b border-dashed border-black">
                  <p className="font-bold text-xs">{clinic?.clinicName || "SmilePet Clinic"}</p>
                  {clinic?.phone && <p className="text-[10px]">โทร: {clinic.phone}</p>}
                  {clinic?.address && <p className="text-[9px] mt-0.5">{clinic.address}</p>}
                </div>

                <div className="py-1.5 border-b border-dashed border-black text-[10px] space-y-0.5">
                  <p>เลขที่บิล: #{completedReceipt.receiptNumber}</p>
                  <p>
                    วันที่:{" "}
                    {new Date(completedReceipt.createdAt).toLocaleString("th-TH", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </p>
                  {completedReceipt.petName && (
                    <p>
                      ผู้ป่วย: {completedReceipt.petName} ({completedReceipt.ownerName || "-"})
                    </p>
                  )}
                </div>

                <div className="py-1.5 border-b border-dashed border-black space-y-1">
                  {completedReceipt.items.map((it) => (
                    <div key={it.variant_id}>
                      <p className="font-semibold">{it.name}</p>
                      <div className="flex justify-between text-[10px]">
                        <span>
                          {it.quantity} x {it.price.toLocaleString()}
                        </span>
                        <span>{(it.quantity * it.price).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="py-1.5 space-y-0.5 text-[11px]">
                  <div className="flex justify-between font-bold text-xs">
                    <span>รวมสุทธิ</span>
                    <span>฿{completedReceipt.total.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>ชำระโดย</span>
                    <span>{completedReceipt.paymentName}</span>
                  </div>
                  {completedReceipt.change > 0 && (
                    <>
                      <div className="flex justify-between text-[10px]">
                        <span>รับเงิน</span>
                        <span>฿{completedReceipt.receivedCash.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span>เงินทอน</span>
                        <span>฿{completedReceipt.change.toLocaleString()}</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="pt-2 mt-1 border-t border-dashed border-black text-center text-[10px]">
                  <p>ขอบคุณที่ใช้บริการครับ</p>
                </div>
              </div>
            </div>

            {/* Print Actions */}
            <div className="p-4 bg-white border-t border-slate-100 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleBrowserPrint58mm}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  <Printer size={15} />
                  <span>พิมพ์ใบเสร็จ 58mm</span>
                </button>
                <button
                  type="button"
                  onClick={handleRawBtPrint58mm}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  <Bluetooth size={15} />
                  <span>พิมพ์ตรง Bluetooth (RawBT)</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                * บน Android ใช้ปุ่ม <strong>RawBT</strong> เพื่อยิงตรงออก Xprinter Bluetooth 58 มม. ได้ในคลิกเดียว
              </p>
              <button
                type="button"
                onClick={() => setCompletedReceipt(null)}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 rounded-xl"
              >
                ปิดหน้าต่าง / เริ่มบิลใหม่
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-400">
          กำลังโหลดหน้าคิดเงิน...
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}
