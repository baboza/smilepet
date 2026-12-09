"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ShoppingCart,
  Menu,
  X,
  Search,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { NAV_GROUPS } from "./SideNav";
import { useSearchStore } from "@/components/ui/GlobalSearchModal";

export function BottomNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { openSearch } = useSearchStore();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const navItems = [
    { label: "ภาพรวม", icon: LayoutDashboard, href: "/dashboard" },
    { label: "ลูกค้า", icon: Users, href: "/patients" },
    { label: "คิดเงิน", icon: ShoppingCart, href: "/pos" },
    { label: "นัดหมาย", icon: CalendarDays, href: "/appointments" },
  ];

  const isMenuRouteActive = NAV_GROUPS.flatMap((g) => g.items).some(
    (item) =>
      !navItems.some((n) => n.href === item.href) &&
      (item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href))
  );

  return (
    <>
      {/* Full Mobile Menu Drawer (All Clinic & Admin Pages) */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex flex-col justify-end"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl border-t border-slate-200 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">เมนูทั้งหมด (Admin)</h2>
                <p className="text-[11px] text-slate-500">เข้าถึงทุกระบบของคลินิกและการจัดการ</p>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="ปิดเมนู"
              >
                <X size={20} />
              </button>
            </div>

            {/* Search & Quick Actions */}
            <div className="px-4 pt-3 pb-2 space-y-2.5 border-b border-slate-100">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  openSearch();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl"
              >
                <Search size={15} className="text-slate-400" />
                <span>ค้นหาลูกค้า, สัตว์เลี้ยง, หรือเบอร์โทร...</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/opd/new"
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100"
                >
                  <Stethoscope size={15} />
                  <span>สร้าง OPD ใหม่</span>
                </Link>
                <Link
                  href="/patients/register"
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-mint-700 bg-mint-50 border border-mint-100"
                >
                  <UserPlus size={15} />
                  <span>ลงทะเบียนใหม่</span>
                </Link>
              </div>
            </div>

            {/* Scrollable Navigation Groups */}
            <div className="overflow-y-auto px-4 py-4 space-y-5 pb-8">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="px-1 mb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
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
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-all border ${
                            isActive
                              ? "bg-mint-50 text-mint-700 font-bold border-mint-200"
                              : "bg-slate-50/70 text-slate-700 hover:bg-slate-100 font-medium border-slate-200/60"
                          }`}
                        >
                          <Icon
                            size={17}
                            className={isActive ? "text-mint-600 shrink-0" : "text-slate-500 shrink-0"}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe z-40">
        <div className="flex justify-around items-center h-16 px-2 mx-auto relative">
          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
                  isActive ? "text-mint-600" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    isActive ? "bg-mint-50" : "bg-transparent"
                  }`}
                >
                  <Icon size={21} strokeWidth={isActive ? 2.4 : 1.9} />
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    isActive ? "text-mint-700" : "text-slate-400"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* More / All Admin Menu Button */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
              menuOpen || isMenuRouteActive ? "text-mint-600" : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <div
              className={`p-1.5 rounded-xl transition-all ${
                menuOpen || isMenuRouteActive ? "bg-mint-50" : "bg-transparent"
              }`}
            >
              <Menu size={21} strokeWidth={menuOpen || isMenuRouteActive ? 2.4 : 1.9} />
            </div>
            <span
              className={`text-[10px] font-semibold ${
                menuOpen || isMenuRouteActive ? "text-mint-700" : "text-slate-400"
              }`}
            >
              เมนูทั้งหมด
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
