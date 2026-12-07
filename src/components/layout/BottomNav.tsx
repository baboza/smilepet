"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, CalendarDays, Scissors, ShoppingCart } from "lucide-react";

export function BottomNav() {
  const pathname = usePathname();

  const navItems = [
    { label: "ภาพรวม", icon: LayoutDashboard, href: "/dashboard" },
    { label: "ลูกค้า", icon: Users, href: "/patients" },
    { label: "คิดเงิน", icon: ShoppingCart, href: "/pos" },
    { label: "นัดหมาย", icon: CalendarDays, href: "/appointments" },
    { label: "อาบน้ำ", icon: Scissors, href: "/grooming" },
  ];

  return (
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
      </div>
    </div>
  );
}
