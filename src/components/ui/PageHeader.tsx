"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { LogOut } from "lucide-react";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/features/auth/contexts/AuthContext";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions, children }: PageHeaderProps) {
  const { user } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {actions}

            {/* Logged-in User Profile Pill in Header */}
            {user && (
              <div className="flex items-center gap-2 pl-2.5 ml-1 border-l border-slate-200/80">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 bg-mint-100 rounded-full flex items-center justify-center text-mint-700 font-bold text-xs border border-mint-200 shrink-0">
                    {user.email?.charAt(0).toUpperCase() || "U"}
                  </div>
                )}
                <div className="hidden xl:block min-w-0 max-w-[140px]">
                  <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate capitalize leading-tight">
                    {user.role || "staff"}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  title="ออกจากระบบ"
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
