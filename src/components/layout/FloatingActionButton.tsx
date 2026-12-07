"use client";

import { useState } from "react";
import { Plus, ShoppingCart, Stethoscope, UserPlus, X } from "lucide-react";
import Link from "next/link";

export function FloatingActionButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px] z-40 transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      <div className="md:hidden fixed bottom-20 right-4 z-50 flex flex-col items-end space-y-3">
        <div
          className={`flex flex-col items-end space-y-2.5 transition-all duration-200 origin-bottom ${
            isOpen ? "scale-100 opacity-100 mb-2" : "scale-0 opacity-0 h-0 pointer-events-none"
          }`}
        >
          <Link
            href="/pos"
            className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-full shadow-lg border border-slate-100 hover:bg-slate-50 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <span className="text-sm font-semibold text-slate-800">คิดเงิน (POS)</span>
            <div className="bg-mint-100 p-2 rounded-full text-mint-700">
              <ShoppingCart size={18} />
            </div>
          </Link>

          <Link
            href="/opd/new"
            className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-full shadow-lg border border-slate-100 hover:bg-slate-50 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <span className="text-sm font-semibold text-slate-800">สร้าง OPD ใหม่</span>
            <div className="bg-blue-100 p-2 rounded-full text-blue-600">
              <Stethoscope size={18} />
            </div>
          </Link>

          <Link
            href="/patients/register"
            className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-full shadow-lg border border-slate-100 hover:bg-slate-50 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <span className="text-sm font-semibold text-slate-800">ลงทะเบียนสัตว์</span>
            <div className="bg-orange-100 p-2 rounded-full text-orange-600">
              <UserPlus size={18} />
            </div>
          </Link>
        </div>

        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`h-14 w-14 rounded-full shadow-lg flex items-center justify-center text-white transition-all duration-200 ${
            isOpen ? "bg-slate-800 rotate-90" : "bg-mint-600 hover:bg-mint-700 active:scale-95"
          }`}
          aria-label="Quick actions"
        >
          {isOpen ? <X size={24} /> : <Plus size={26} strokeWidth={2.5} />}
        </button>
      </div>
    </>
  );
}
