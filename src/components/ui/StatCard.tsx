"use client";

import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  colorScheme: "blue" | "mint" | "orange" | "purple" | "pink" | "red";
  onClick?: () => void;
}

const colorMap = {
  blue: "bg-blue-50 text-blue-600 ring-blue-100",
  mint: "bg-mint-50 text-mint-600 ring-mint-100",
  orange: "bg-orange-50 text-orange-600 ring-orange-100",
  purple: "bg-purple-50 text-purple-600 ring-purple-100",
  pink: "bg-pink-50 text-pink-600 ring-pink-100",
  red: "bg-red-50 text-red-600 ring-red-100",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  colorScheme,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group relative overflow-hidden bg-white p-4 rounded-xl border border-slate-200/80 flex items-start justify-between gap-3 text-left transition-all ${
        onClick
          ? "hover:border-slate-300 hover:shadow-sm active:scale-[0.99] cursor-pointer"
          : "cursor-default"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 truncate">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums tracking-tight truncate">
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-xl ring-1 shrink-0 ${colorMap[colorScheme]}`}>
        <Icon size={18} strokeWidth={2.2} />
      </div>
    </button>
  );
}
