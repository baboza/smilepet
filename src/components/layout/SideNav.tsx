"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ClipboardList,
  Stethoscope,
  UserPlus,
  Scissors,
  Home,
  PieChart,
  ShieldAlert,
  Search,
  Receipt,
  FileHeart,
  ShoppingCart,
  Sparkles,
  Globe,
  PawPrint,
} from "lucide-react";
import { useSearchStore } from "@/components/ui/GlobalSearchModal";
import { useQuery } from "@tanstack/react-query";
import { fetchClinicSettings, QUERY_KEYS } from "@/lib/queries";

export const NAV_GROUPS = [
  {
    title: "คลินิก & ทะเบียน",
    items: [
      { label: "ภาพรวม (Dashboard)", icon: LayoutDashboard, href: "/dashboard" },
      { label: "ทะเบียนลูกค้า & สัตว์", icon: Users, href: "/patients" },
      { label: "ประวัติการรักษา (OPD)", icon: FileHeart, href: "/opd" },
    ],
  },
  {
    title: "บริการ & ปฏิบัติการ",
    items: [
      { label: "ตารางนัดหมาย", icon: CalendarDays, href: "/appointments" },
      { label: "อาบน้ำตัดขน", icon: Scissors, href: "/grooming" },
      { label: "ฝากเลี้ยงแมว", icon: Home, href: "/hotel" },
      { label: "ผู้ป่วยใน (Admit)", icon: ClipboardList, href: "/admit" },
    ],
  },
  {
    title: "การเงิน & จัดการระบบ",
    items: [
      { label: "คิดเงิน (POS)", icon: ShoppingCart, href: "/pos" },
      { label: "ยอดขาย / บิล", icon: Receipt, href: "/sales" },
      { label: "รายงานสถิติ", icon: PieChart, href: "/reports" },
      { label: "วิเคราะห์การตลาด", icon: Sparkles, href: "/marketing" },
      { label: "จัดการแจ้งหาย (Find)", icon: PawPrint, href: "/lost-found-admin" },
      { label: "จัดการเว็บไซต์ & SEO", icon: Globe, href: "/cms" },
      { label: "ตั้งค่าระบบ (Admin)", icon: ShieldAlert, href: "/admin" },
    ],
  },
];

export function SideNav() {
  const pathname = usePathname();
  const { openSearch } = useSearchStore();

  const { data: clinicData } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    staleTime: 10 * 60 * 1000,
  });

  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 bg-white border-r border-slate-200/80 h-screen sticky top-0 z-40 select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
        {clinicData?.logoUrl ? (
          <img
            src={clinicData.logoUrl}
            alt="Clinic Logo"
            className="w-9 h-9 object-contain rounded-lg border border-slate-100 p-0.5 bg-white shrink-0"
          />
        ) : (
          <div className="w-9 h-9 bg-mint-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm">
            <Stethoscope size={19} />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-slate-900 tracking-tight truncate">
            {clinicData?.clinicName || "SmilePet Clinic"}
          </h1>
          <p className="text-[11px] text-slate-400 font-medium truncate">
            Clinic Management System
          </p>
        </div>
      </div>

      {/* Quick Global Search Trigger */}
      <div className="px-3.5 pt-3.5 pb-1">
        <button
          onClick={openSearch}
          className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl transition-colors"
        >
          <span className="flex items-center gap-2">
            <Search size={14} className="text-slate-400" />
            <span>ค้นหาด่วน...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all ${
                      isActive
                        ? "bg-mint-50 text-mint-700 font-semibold shadow-[inset_0_0_0_1px_rgba(22,163,74,0.12)]"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                    }`}
                  >
                    <Icon
                      size={17}
                      strokeWidth={isActive ? 2.25 : 1.85}
                      className={isActive ? "text-mint-600" : "text-slate-400"}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Quick Actions */}
        <div className="pt-3 border-t border-slate-100">
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            ทำรายการด่วน
          </p>
          <div className="space-y-1">
            <Link
              href="/opd/new"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-blue-700 bg-blue-50/70 hover:bg-blue-50 transition-colors"
            >
              <Stethoscope size={16} />
              <span>สร้าง OPD ใหม่</span>
            </Link>
            <Link
              href="/patients/register"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-mint-700 bg-mint-50/70 hover:bg-mint-50 transition-colors"
            >
              <UserPlus size={16} />
              <span>ลงทะเบียนลูกค้า / สัตว์</span>
            </Link>
          </div>
        </div>
      </nav>
    </aside>
  );
}
