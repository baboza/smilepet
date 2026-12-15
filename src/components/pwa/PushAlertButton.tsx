"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Bell, BellRing, CheckCircle2, X } from "lucide-react";
import { THAI_PROVINCES } from "@/lib/thaiProvinces";
import {
  getSavedPushSubscription,
  listenForegroundPush,
  subscribeToLostFoundPush,
  unsubscribeFromLostFoundPush,
} from "@/lib/pushNotifications";

export function PushAlertButton({
  defaultProvince = "ทั้งหมด",
  uid,
}: {
  defaultProvince?: string;
  uid?: string | null;
}) {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscribedProvince, setSubscribedProvince] = useState(defaultProvince);
  const [selectedProvince, setSelectedProvince] = useState(defaultProvince);
  const [openModal, setOpenModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isIosBrowser, setIsIosBrowser] = useState(false);
  const [toast, setToast] = useState<{ title: string; body: string; url: string } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = getSavedPushSubscription();
    if (saved.token) {
      setIsSubscribed(true);
      if (saved.province) {
        setSubscribedProvince(saved.province);
        setSelectedProvince(saved.province);
      }
    }

    if (typeof window !== "undefined") {
      const ua = window.navigator.userAgent;
      const ios = /iPad|iPhone|iPod/.test(ua);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsIosBrowser(ios && !standalone);
    }

    let cleanup: (() => void) | undefined;
    listenForegroundPush((payload) => {
      setToast(payload);
      setTimeout(() => setToast(null), 7000);
    }).then((unsub) => {
      cleanup = unsub;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  const handleSubscribe = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    const res = await subscribeToLostFoundPush({
      province: selectedProvince,
      uid,
    });
    if (res.ok) {
      setIsSubscribed(true);
      setSubscribedProvince(selectedProvince);
      setStatusMessage("เปิดรับแจ้งเตือนเรียบร้อยแล้ว! เมื่อมีเคสใหม่ระบบจะเด้งแจ้งเตือนทันที");
    } else {
      setStatusMessage(res.error || "ไม่สามารถเปิดแจ้งเตือนได้");
    }
    setIsLoading(false);
  };

  const handleUnsubscribe = async () => {
    setIsLoading(true);
    await unsubscribeFromLostFoundPush();
    setIsSubscribed(false);
    setStatusMessage("ปิดการแจ้งเตือนแล้ว");
    setIsLoading(false);
  };

  const handleTestPush = async () => {
    const saved = getSavedPushSubscription();
    if (!saved.token) {
      setStatusMessage("กรุณากดเปิดรับแจ้งเตือนก่อนทดสอบครับ");
      return;
    }
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/lost-found/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "test", token: saved.token }),
      });
      const data = await res.json();
      if (res.ok && data.sent > 0) {
        setStatusMessage("ส่งแจ้งเตือนทดสอบแล้ว! เช็กที่แถบแจ้งเตือนมือถือได้เลยครับ");
      } else {
        setStatusMessage(
          `ยังส่งไม่ได้: ${data.detail || data.skippedReason || data.error || "unknown"}`
        );
      }
    } catch {
      setStatusMessage("เชื่อมต่อเซิร์ฟเวอร์แจ้งเตือนไม่สำเร็จ");
    }
    setIsLoading(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStatusMessage(null);
          setOpenModal(true);
        }}
        title={isSubscribed ? `กำลังรับแจ้งเตือน (${subscribedProvince})` : "เปิดรับแจ้งเตือนสัตว์หาย"}
        className={`w-9 h-9 sm:w-auto sm:px-3 sm:py-1.5 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
          isSubscribed
            ? "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
        }`}
      >
        {isSubscribed ? <BellRing size={15} /> : <Bell size={15} />}
        <span className="hidden sm:inline">{isSubscribed ? "แจ้งเตือนเปิดอยู่" : "แจ้งเตือน"}</span>
      </button>

      {mounted &&
        openModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
            onClick={() => setOpenModal(false)}
          >
            <div
              className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-5 space-y-4 shadow-xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 pr-6">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <BellRing size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    รับแจ้งเตือนสัตว์หายใกล้คุณ
                  </h3>
                  <p className="text-xs text-slate-500">
                    แจ้งเตือนทันทีเมื่อมีประกาศใหม่หรือมีคนส่งเบาะแส
                  </p>
                </div>
              </div>

              {isIosBrowser && (
                <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] text-sky-800 leading-relaxed">
                  📱 <strong>สำหรับ iPhone / iPad:</strong> กรุณากดปุ่ม <strong>&ldquo;ติดตั้งแอป&rdquo;</strong> ลงหน้าจอโฮม แล้วเปิดจากไอคอนแอปจึงจะรับแจ้งเตือนได้ครับ
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  เลือกจังหวัดที่ต้องการรับแจ้งเตือน
                </label>
                <select
                  value={selectedProvince}
                  onChange={(e) => setSelectedProvince(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-mint-500/30"
                >
                  <option value="ทั้งหมด">ทุกจังหวัดทั่วไทย (ทั้งหมด)</option>
                  {THAI_PROVINCES.map((pv) => (
                    <option key={pv} value={pv}>
                      {pv}
                    </option>
                  ))}
                </select>
              </div>

              {statusMessage && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 flex items-start gap-2">
                  <CheckCircle2 size={15} className="text-mint-600 shrink-0 mt-0.5" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleSubscribe}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold transition"
                >
                  {isLoading
                    ? "กำลังบันทึก..."
                    : isSubscribed
                      ? "อัปเดตจังหวัดรับแจ้งเตือน"
                      : "เปิดรับแจ้งเตือนสัตว์หาย"}
                </button>
                {isSubscribed && (
                  <>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleTestPush}
                      className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold transition"
                    >
                      ทดสอบส่งแจ้งเตือนมาที่เครื่องนี้
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleUnsubscribe}
                      className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold transition"
                    >
                      ปิดการแจ้งเตือน
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Foreground In-App Notification Toast */}
      {mounted &&
        toast &&
        createPortal(
          <div className="fixed bottom-20 sm:bottom-5 right-4 left-4 sm:left-auto sm:max-w-sm z-[100] bg-slate-900 text-white rounded-2xl p-3.5 shadow-xl border border-slate-700 flex items-start gap-3">
            <BellRing size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{toast.title}</p>
              <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">{toast.body}</p>
              <Link
                href={toast.url}
                onClick={() => setToast(null)}
                className="inline-block mt-1.5 text-[11px] font-bold text-mint-400 hover:underline"
              >
                เปิดดูประกาศ →
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="ปิด"
            >
              <X size={15} />
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
