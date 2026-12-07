"use client";

import { BottomNav } from "./BottomNav";
import { FloatingActionButton } from "./FloatingActionButton";
import { SideNav } from "./SideNav";
import { GlobalSearchModal } from "@/components/ui/GlobalSearchModal";

interface MobileShellProps {
  children: React.ReactNode;
  hideFab?: boolean;
  hideBottomNav?: boolean;
}

export function MobileShell({
  children,
  hideFab = false,
  hideBottomNav = false,
}: MobileShellProps) {
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <SideNav />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 w-full relative">
        <main className="flex-1 w-full pb-24 md:pb-10 relative">
          {children}
        </main>

        {/* Mobile-only FAB & BottomNav */}
        {!hideFab && <FloatingActionButton />}
        {!hideBottomNav && <BottomNav />}
      </div>

      <GlobalSearchModal />
    </div>
  );
}
