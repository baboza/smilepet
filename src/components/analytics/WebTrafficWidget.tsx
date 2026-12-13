"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Eye, Users, Globe, PawPrint, BookOpen, Image as ImageIcon } from "lucide-react";
import {
  fetchSiteAnalytics,
  getThaiDateString,
  SITE_ANALYTICS_QUERY_KEY,
} from "@/lib/siteAnalytics";
import { formatThaiDate } from "@/lib/lostFoundUtils";

export function WebTrafficWidget({ compact = false }: { compact?: boolean }) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: SITE_ANALYTICS_QUERY_KEY,
    queryFn: () => fetchSiteAnalytics(30),
    staleTime: 1000 * 60 * 3,
  });

  const todayStr = getThaiDateString();

  const summary = useMemo(() => {
    const todayRow = rows.find((r) => r.date === todayStr);
    const last7 = rows.slice(0, 7);
    const sum = (list: typeof rows, key: keyof (typeof rows)[number]) =>
      list.reduce((acc, item) => acc + (Number(item[key]) || 0), 0);

    return {
      todayViews: todayRow?.totalViews || 0,
      todayUnique: todayRow?.uniqueVisitors || 0,
      todayClinic: todayRow?.clinicHomeViews || 0,
      todayBlog: todayRow?.blogViews || 0,
      todayLostFound: todayRow?.lostFoundViews || 0,
      todayPosters: todayRow?.posterDownloads || 0,
      last7Views: sum(last7, "totalViews"),
      last7Clinic: sum(last7, "clinicHomeViews"),
      last7LostFound: sum(last7, "lostFoundViews"),
      last7Posters: sum(last7, "posterDownloads"),
      last30Views: sum(rows, "totalViews"),
      last30Unique: sum(rows, "uniqueVisitors"),
      last30Clinic: sum(rows, "clinicHomeViews"),
      last30Blog: sum(rows, "blogViews"),
      last30LostFound: sum(rows, "lostFoundViews"),
      last30Posters: sum(rows, "posterDownloads"),
    };
  }, [rows, todayStr]);

  const chartData = useMemo(() => {
    return [...rows]
      .slice(0, 14)
      .reverse()
      .map((r) => ({
        label: r.date.slice(5),
        "หน้าแรกคลินิก": r.clinicHomeViews,
        "แจ้งหาย (/find)": r.lostFoundViews,
        "สร้างโปสเตอร์": r.posterDownloads,
        "บทความ Blog": r.blogViews,
      }));
  }, [rows]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Eye size={17} className="text-mint-600" />
            สถิติผู้เข้าชมเว็บไซต์ (SmilePet &amp; /find)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            นับเฉพาะหน้าเว็บสาธารณะอัตโนมัติ (ไม่รวมพนักงานเปิดหลังบ้าน) • เก็บแบบสรุปรายวันประหยัดโควต้า
          </p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-mint-50 text-mint-700 border border-mint-200 self-start sm:self-auto">
          วันนี้ {summary.todayViews.toLocaleString()} ครั้ง ({summary.todayUnique.toLocaleString()} คน)
        </span>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ยอดเข้าดูรวม (30 วัน)</span>
            <Users size={14} className="text-slate-400" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
            {summary.last30Views.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            7 วันล่าสุด: {summary.last7Views.toLocaleString()} ครั้ง
          </p>
        </div>

        <div className="rounded-2xl border border-mint-200/80 bg-mint-50/50 p-3.5">
          <div className="flex items-center justify-between text-xs text-mint-800 font-semibold">
            <span>หน้าแรก SmilePet (/)</span>
            <Globe size={14} className="text-mint-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-mint-900 mt-1">
            {summary.last30Clinic.toLocaleString()}
          </p>
          <p className="text-[11px] text-mint-700 mt-0.5">
            วันนี้: {summary.todayClinic.toLocaleString()} • 7 วัน: {summary.last7Clinic.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-3.5">
          <div className="flex items-center justify-between text-xs text-rose-800 font-semibold">
            <span>แจ้งหาย (/find)</span>
            <PawPrint size={14} className="text-rose-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-rose-900 mt-1">
            {summary.last30LostFound.toLocaleString()}
          </p>
          <p className="text-[11px] text-rose-700 mt-0.5">
            วันนี้: {summary.todayLostFound.toLocaleString()} • 7 วัน: {summary.last7LostFound.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5">
          <div className="flex items-center justify-between text-xs text-amber-900 font-semibold">
            <span>สร้างโปสเตอร์</span>
            <ImageIcon size={14} className="text-amber-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-amber-950 mt-1">
            {summary.last30Posters.toLocaleString()}
          </p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            วันนี้: {summary.todayPosters.toLocaleString()} • 7 วัน: {summary.last7Posters.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5">
          <div className="flex items-center justify-between text-xs text-blue-800 font-semibold">
            <span>บทความ SEO (/blog)</span>
            <BookOpen size={14} className="text-blue-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-blue-900 mt-1">
            {summary.last30Blog.toLocaleString()}
          </p>
          <p className="text-[11px] text-blue-700 mt-0.5">
            วันนี้: {summary.todayBlog.toLocaleString()} ครั้ง
          </p>
        </div>
      </div>

      {/* Chart + Daily Table */}
      {!compact && (
        <>
          {isLoading ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              กำลังโหลดกราฟสถิติ...
            </div>
          ) : chartData.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
              ยังไม่มีข้อมูลผู้เข้าชม (จะเริ่มเก็บอัตโนมัติเมื่อมีคนเปิดหน้า /, /blog หรือ /find)
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              <div className="lg:col-span-2 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="หน้าแรกคลินิก"
                      stroke="#059669"
                      fill="#a7f3d0"
                      fillOpacity={0.45}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="แจ้งหาย (/find)"
                      stroke="#e11d48"
                      fill="#fecdd3"
                      fillOpacity={0.45}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="สร้างโปสเตอร์"
                      stroke="#d97706"
                      fill="#fde68a"
                      fillOpacity={0.4}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="บทความ Blog"
                      stroke="#2563eb"
                      fill="#bfdbfe"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="border border-slate-200/80 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">วันที่</th>
                      <th className="text-right px-2 py-2 font-semibold">คลินิก</th>
                      <th className="text-right px-2 py-2 font-semibold">แจ้งหาย</th>
                      <th className="text-right px-2 py-2 font-semibold">โปสเตอร์</th>
                      <th className="text-right px-3 py-2 font-semibold">รวม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.slice(0, 10).map((r) => (
                      <tr key={r.date} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 text-slate-700 font-medium">
                          {formatThaiDate(r.date)}
                        </td>
                        <td className="px-2 py-2 text-right text-mint-700 font-semibold">
                          {r.clinicHomeViews}
                        </td>
                        <td className="px-2 py-2 text-right text-rose-600 font-semibold">
                          {r.lostFoundViews}
                        </td>
                        <td className="px-2 py-2 text-right text-amber-700 font-semibold">
                          {r.posterDownloads}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-900 font-bold">
                          {r.totalViews}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
