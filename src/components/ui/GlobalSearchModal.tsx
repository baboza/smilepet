"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Search, X, User, Cat, Dog, ArrowRight } from "lucide-react";
import { create } from "zustand";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

interface SearchStore {
  isOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
}

export const useSearchStore = create<SearchStore>((set) => ({
  isOpen: false,
  openSearch: () => set({ isOpen: true }),
  closeSearch: () => set({ isOpen: false }),
  toggleSearch: () => set((s) => ({ isOpen: !s.isOpen })),
}));

const QUICK_PAGES = [
  { title: "Dashboard ภาพรวม", subtitle: "หน้าหลักคลินิก", href: "/dashboard" },
  { title: "ลงทะเบียนลูกค้า / สัตว์ใหม่", subtitle: "เพิ่มข้อมูลเข้าสู่ระบบ", href: "/patients/register" },
  { title: "สร้าง OPD ใหม่", subtitle: "บันทึกการตรวจรักษา", href: "/opd/new" },
  { title: "นัดหมายใหม่", subtitle: "เพิ่มคิวนัดหมาย", href: "/appointments/new" },
  { title: "คิดเงิน (POS & พิมพ์ 58mm)", subtitle: "เปิดหน้าคิดเงินส่งเข้า Loyverse", href: "/pos" },
  { title: "วิเคราะห์การตลาด & พยากรณ์", subtitle: "ดูยอดหมวดที่ตก พยากรณ์ยอดขาย และข้อแนะนำ", href: "/marketing" },
  { title: "จัดการแจ้งหาย (SmilePet Find)", subtitle: "จัดการประกาศสัตว์หาย พบหลง และเบาะแส", href: "/lost-found-admin" },
  { title: "จัดการเว็บไซต์ & SEO (CMS)", subtitle: "แก้ไขบริการหน้าเว็บและเขียนบทความ SEO", href: "/cms" },
  { title: "รายงานสถิติ (Reports)", subtitle: "วิเคราะห์ยอดขายและเคส", href: "/reports" },
];

export function GlobalSearchModal() {
  const { isOpen, closeSearch, toggleSearch } = useSearchStore();
  const [searchTerm, setSearchTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleSearch();
      } else if (e.key === "Escape" && isOpen) {
        closeSearch();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, toggleSearch, closeSearch]);

  // Share the cached directory so search is instant (0ms)
  const { data: directory, isLoading } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
    enabled: isOpen,
  });

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setSearchTerm("");
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    if (!trimmed || !directory) return [];

    const matchedOwners = directory.owners
      .filter(
        (o) =>
          o.name.toLowerCase().includes(trimmed) ||
          (o.phone && o.phone.toLowerCase().includes(trimmed))
      )
      .slice(0, 6)
      .map((o) => ({
        type: "owner" as const,
        id: o.id,
        title: o.name,
        subtitle: o.phone || "ไม่มีเบอร์โทร",
        href: `/patients/${o.id}`,
      }));

    const matchedPets = directory.pets
      .filter((p) => p.name.toLowerCase().includes(trimmed))
      .slice(0, 6)
      .map((p) => {
        const owner = directory.ownersMap.get(p.ownerId);
        return {
          type: "pet" as const,
          species: p.species,
          id: p.id,
          title: p.name,
          subtitle: owner ? `เจ้าของ: ${owner.name}` : "ไม่ระบุเจ้าของ",
          href: owner ? `/patients/${owner.id}` : "/patients",
        };
      });

    return [...matchedOwners, ...matchedPets].slice(0, 10);
  }, [searchTerm, directory]);

  if (!isOpen) return null;

  const navigateTo = (href: string) => {
    closeSearch();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity"
        onClick={closeSearch}
      />

      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden relative z-10">
        <div className="flex items-center border-b border-slate-100 px-4 py-3 gap-2">
          <Search className="text-slate-400 shrink-0" size={18} />
          <input
            ref={inputRef}
            type="text"
            className="flex-1 bg-transparent outline-none text-sm py-1 text-slate-900 placeholder-slate-400"
            placeholder="ค้นหาชื่อลูกค้า, ชื่อสัตว์เลี้ยง, เบอร์โทร..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
            >
              <X size={16} />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-slate-100 rounded border border-slate-200">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {!searchTerm.trim() ? (
            <div className="py-1">
              <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                ทางลัดด่วน (Quick Actions)
              </p>
              {QUICK_PAGES.map((item) => (
                <button
                  key={item.href}
                  onClick={() => navigateTo(item.href)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left group"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800 group-hover:text-mint-700">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-400">{item.subtitle}</p>
                  </div>
                  <ArrowRight size={15} className="text-slate-300 group-hover:text-mint-600 transition-colors" />
                </button>
              ))}
            </div>
          ) : isLoading ? (
            <div className="py-10 text-center text-sm text-slate-400">กำลังโหลดฐานข้อมูล...</div>
          ) : results.length > 0 ? (
            <div className="space-y-0.5">
              {results.map((item) => (
                <button
                  key={`${item.type}-${item.id}`}
                  onClick={() => navigateTo(item.href)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      item.type === "owner"
                        ? "bg-blue-50 text-blue-600"
                        : "bg-mint-50 text-mint-600"
                    }`}
                  >
                    {item.type === "owner" ? (
                      <User size={17} />
                    ) : item.species === "แมว" ? (
                      <Cat size={17} />
                    ) : (
                      <Dog size={17} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                  </div>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">
                    {item.type === "owner" ? "เจ้าของ" : "สัตว์เลี้ยง"}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-400">
              ไม่พบข้อมูลที่ตรงกับ &ldquo;{searchTerm}&rdquo;
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
