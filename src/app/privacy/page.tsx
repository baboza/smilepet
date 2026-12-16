import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "นโยบายความเป็นส่วนตัว (Privacy Policy) | SmilePet Find",
  description:
    "นโยบายความเป็นส่วนตัวสำหรับเว็บไซต์และแอปพลิเคชัน SmilePet Find โดยคลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
  alternates: {
    canonical: "https://smilepet.site/privacy",
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/find"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 hover:text-mint-700"
          >
            <ArrowLeft size={18} />
            <span>กลับหน้า SmilePet Find</span>
          </Link>
          <span className="text-xs font-semibold text-slate-500">Privacy Policy</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-mint-100 text-mint-700 flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                นโยบายความเป็นส่วนตัว (Privacy Policy)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                อัปเดตล่าสุด: 16 ธันวาคม 2569 • SmilePet Find (คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม)
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">1. ข้อมูลที่เราเก็บรวบรวม</h2>
            <p>
              แอปพลิเคชันและเว็บไซต์ <strong>SmilePet Find</strong> (https://smilepet.site/find)
              ให้บริการเป็นศูนย์กลางแจ้งสัตว์เลี้ยงหายและตามหาเจ้าของโดยไม่จำเป็นต้องสมัครสมาชิก
              เราเก็บข้อมูลเฉพาะที่ผู้ใช้งานกรอกและส่งมาด้วยความสมัครใจ ได้แก่:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>รายละเอียดสัตว์เลี้ยงที่หายหรือพบ (ชื่อ, สายพันธุ์, สีขน, เพศ, รูปภาพ, วันเวลา และสถานที่)</li>
              <li>ข้อมูลติดต่อกลับสำหรับประกาศ (ชื่อผู้ติดต่อ, เบอร์โทรศัพท์ หรือลิงก์โพสต์สาธารณะต้นทาง)</li>
              <li>พิกัดตำแหน่ง (GPS) เฉพาะเมื่อผู้ใช้กดอนุญาตเพื่อปักหมุดจุดหายหรือค้นหาประกาศ &ldquo;ใกล้ฉัน&rdquo;</li>
              <li>รหัสอุปกรณ์สำหรับแจ้งเตือน (FCM Token) เฉพาะเมื่อผู้ใช้กดเปิดรับแจ้งเตือนสัตว์หาย</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">2. การขอสิทธิ์บนอุปกรณ์มือถือ</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>รูปภาพและสื่อ (Photos/Media):</strong> ใช้เฉพาะเมื่อผู้ใช้เลือกรูปสัตว์เลี้ยงเพื่ออัปโหลดลงประกาศหรือสร้างโปสเตอร์
              </li>
              <li>
                <strong>ตำแหน่งที่ตั้ง (Location):</strong> ใช้เฉพาะเมื่อผู้ใช้กดปักหมุดแผนที่หรือค้นหาสัตว์เลี้ยงหายใกล้ฉัน ไม่มีการติดตามตำแหน่งเบื้องหลัง
              </li>
              <li>
                <strong>การแจ้งเตือน (Notifications):</strong> ใช้แจ้งเตือนประกาศสัตว์หายในจังหวัดที่ติดตามหรือเบาะแสใหม่ในโพสต์ของผู้ใช้
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">3. การเปิดเผยและการคุ้มครองข้อมูล (PDPA)</h2>
            <p>
              ข้อมูลประกาศสัตว์หายและรูปภาพจะถูกเผยแพร่บนหน้าเว็บไซต์และแผนที่สาธารณะเพื่อให้ประชาชนช่วยตามหาสัตว์เลี้ยง
              เราไม่ขายหรือส่งต่อข้อมูลส่วนบุคคลให้บุคคลภายนอกเพื่อการโฆษณา สำหรับเคสที่แชร์ต่อจากโพสต์สาธารณะ
              ระบบจะไม่เก็บเบอร์โทรศัพท์ส่วนบุคคลและจะลิงก์กลับไปยังโพสต์ต้นทาง
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">4. การแก้ไขหรือขอลบข้อมูล</h2>
            <p>
              ผู้ใช้งานสามารถแก้ไข ปิดเคส (&ldquo;กลับบ้านแล้ว&rdquo;) หรือขอลบประกาศและข้อมูลติดต่อของตนเองได้ตลอดเวลาผ่านหน้าประกาศ
              หรือติดต่อผู้ดูแลระบบโดยตรง:
            </p>
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-xs sm:text-sm space-y-1">
              <p className="font-bold text-slate-900">คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม (SmilePet Clinic)</p>
              <p>เว็บไซต์: https://smilepet.site</p>
              <p>โทรศัพท์: 092-620-9566</p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
