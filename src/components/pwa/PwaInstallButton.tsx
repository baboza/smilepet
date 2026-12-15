"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Smartphone, Share, PlusSquare, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/**
 * Compact PWA install button for Android (beforeinstallprompt) and iOS Safari (Add to Home Screen guide).
 * Automatically hides when already running in standalone mode.
 */
export function PwaInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    setIsInstalled(false);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => null);
    }

    const ua = window.navigator.userAgent;
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (isInstalled || (!deferredPrompt && !isIos)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        title="ติดตั้งแอป SmilePet ลงหน้าจอมือถือ"
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold bg-mint-50 hover:bg-mint-100 text-mint-700 border border-mint-200 transition cursor-pointer shrink-0"
      >
        <Smartphone size={14} />
        <span>ติดตั้งแอป</span>
      </button>

      {mounted &&
        showIosGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
            onClick={() => setShowIosGuide(false)}
          >
            <div
              className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-5 space-y-4 shadow-xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 pr-6">
                <img
                  src="/icons/icon-192.png"
                  alt="SmilePet"
                  className="w-11 h-11 rounded-2xl border border-slate-200"
                />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    ติดตั้ง SmilePet ลงหน้าจอมือถือ
                  </h3>
                  <p className="text-xs text-slate-500">เปิดใช้งานเร็วเหมือนแอปบน iPhone / iPad</p>
                </div>
              </div>

              <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70">
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0 text-sky-600">
                    <Share size={13} />
                  </span>
                  <span>
                    1. แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบด้านล่างของ Safari
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-800">
                    <PlusSquare size={13} />
                  </span>
                  <span>
                    2. เลื่อนลงแล้วเลือก <strong>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo;</strong>
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
