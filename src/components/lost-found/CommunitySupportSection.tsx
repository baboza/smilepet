"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Coffee, ExternalLink, Heart, ShoppingBag, Sparkles, X, Download, PawPrint } from "lucide-react";
import {
  CMS_QUERY_KEYS,
  DEFAULT_AFFILIATE_PRODUCTS,
  fetchAffiliateProducts,
  type AffiliateProduct,
} from "@/lib/cms";

interface SupportCoffeeModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
}

export function SupportCoffeeModal({
  open,
  onClose,
  title = "เลี้ยงกาแฟผู้พัฒนา SmilePet",
  subtitle = "แพลตฟอร์มนี้เปิดให้ใช้งานฟรีทั้ง 77 จังหวัด ไม่มีค่าใช้จ่ายในการลงประกาศ หากระบบนี้ช่วยให้น้องๆ ได้กลับบ้าน สามารถร่วมสนับสนุนค่าเซิร์ฟเวอร์และกาแฟให้ทีมพัฒนาได้ตามกำลังครับ",
}: SupportCoffeeModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-2 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Coffee className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col items-center">
          <img
            src="/images/coffee-qr.jpg"
            alt="PromptPay QR Code จิรวัฒน์ สุราสา"
            className="w-full max-w-[240px] rounded-xl object-contain shadow-xs"
          />
          <div className="mt-2.5 text-center">
            <p className="text-xs font-bold text-slate-800">พร้อมเพย์ (PromptPay)</p>
            <p className="text-xs text-slate-500">ชื่อบัญชี: จิรวัฒน์ สุราสา</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <a
            href="/images/coffee-qr.jpg"
            download="smilepet-promptpay-qr.jpg"
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
          >
            <Download className="w-3.5 h-3.5" /> บันทึกรูป QR
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-3 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold transition"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}

interface PetAffiliateStripProps {
  title?: string;
  subtitle?: string;
  maxItems?: number;
}

export function PetAffiliateStrip({
  title = "อุปกรณ์กันน้องหาย & ดูแลสัตว์แนะนำ",
  subtitle = "คัดสรรไอเทมจำเป็นสำหรับคนรักสัตว์ ช่วยป้องกันน้องหลุดหายและดูแลสุขภาพ",
  maxItems = 4,
}: PetAffiliateStripProps) {
  const { data: products = DEFAULT_AFFILIATE_PRODUCTS } = useQuery<AffiliateProduct[]>({
    queryKey: CMS_QUERY_KEYS.affiliateProducts,
    queryFn: fetchAffiliateProducts,
    initialData: DEFAULT_AFFILIATE_PRODUCTS,
    staleTime: 1000 * 60 * 10,
  });

  const activeItems = products.filter((p) => p.active !== false).slice(0, maxItems);
  if (activeItems.length === 0) return null;

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-600 bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 rounded-full mb-1.5">
            <ShoppingBag className="w-3 h-3" /> Shopee แนะนำ • ช่วยสนับสนุนเว็บฟรี
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {activeItems.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:bg-orange-50/40 hover:border-orange-300 p-3.5 transition"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-2xs shrink-0">
                  {item.emoji || <PawPrint className="w-4 h-4 text-mint-600" />}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100/80 text-orange-700">
                  {item.badge}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-orange-700 transition line-clamp-2">
                {item.title}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                {item.subtitle}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800">{item.priceText}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 group-hover:translate-x-0.5 transition">
                ดูใน Shopee <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </a>
        ))}
      </div>

      <p className="text-[10px] text-slate-400 text-right">
        * ลิงก์แนะนำสินค้า (Affiliate) หากคุณสั่งซื้อผ่านลิงก์นี้ ทางเว็บจะได้รับค่าคอมมิชชั่นเล็กน้อยเพื่อนำไปเป็นค่าเซิร์ฟเวอร์โดยไม่เพิ่มราคาสินค้าครับ
      </p>
    </section>
  );
}

export function CoffeeSupportBanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="pt-2 pb-1 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-200/70">
        <p className="text-center sm:text-left">
          SmilePet Find • พื้นที่ฟรีสำหรับคนรักสัตว์ 77 จังหวัด ไม่มีค่าใช้จ่าย
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-700 font-medium transition cursor-pointer"
        >
          <Coffee className="w-3.5 h-3.5" /> เลี้ยงกาแฟผู้พัฒนา
        </button>
      </div>

      <SupportCoffeeModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
