"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import {
  Settings,
  Users,
  Save,
  ShieldAlert,
  Plus,
  X,
  Camera,
  Stethoscope,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  Building2,
  Phone,
  MapPin,
  Edit3,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, setDoc, collection, getDocs, addDoc, updateDoc, deleteDoc } from "firebase/firestore";

import { clinicSettingsSchema, ClinicSettingsFormValues } from "@/features/admin/schemas/admin";
import { useAuth } from "@/features/auth/contexts/AuthContext";
import { db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { SearchBar } from "@/components/ui/SearchBar";
import { fetchClinicSettings, QUERY_KEYS } from "@/lib/queries";

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Super Admin",
  owner: "เจ้าของคลินิก (Owner)",
  admin: "ผู้ดูแลระบบ (Admin)",
  doctor: "สัตวแพทย์ (Doctor)",
  reception: "ต้อนรับ (Reception)",
  staff: "เจ้าหน้าที่ (Staff)",
  customer: "ผู้ใช้ทั่วไป (Customer)",
};

export default function AdminPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"settings" | "staff">("settings");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("doctor");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [logoImageFile, setLogoImageFile] = useState<File | null>(null);
  const [logoImagePreview, setLogoImagePreview] = useState<string | null>(null);
  const [staffSearch, setStaffSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ทั้งหมด");
  const logoInputRef = useRef<HTMLInputElement>(null);

  const {
    register: registerSettings,
    handleSubmit: handleSubmitSettings,
    reset: resetSettings,
    watch: watchSettings,
  } = useForm<ClinicSettingsFormValues>({
    resolver: zodResolver(clinicSettingsSchema),
    defaultValues: { clinicName: "", phone: "", address: "" },
  });

  const watchedName = watchSettings("clinicName");
  const watchedPhone = watchSettings("phone");
  const watchedAddress = watchSettings("address");

  const {
    register: registerStaff,
    handleSubmit: handleSubmitStaff,
    reset: resetStaff,
    formState: { isSubmitting: isSubmittingStaff },
  } = useForm({
    defaultValues: { name: "", email: "", role: "doctor" },
  });

  const { data: settingsData, isLoading: loadingSettings } = useQuery({
    queryKey: QUERY_KEYS.clinicSettings,
    queryFn: fetchClinicSettings,
    enabled: !!user,
  });

  const {
    data: staffsList = [],
    isLoading: loadingStaffs,
    refetch: refetchStaffs,
  } = useQuery({
    queryKey: ["staffs"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, "users"));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (settingsData) {
      resetSettings({
        clinicName: settingsData.clinicName || "",
        phone: settingsData.phone || "",
        address: settingsData.address || "",
        logoUrl: settingsData.logoUrl || "",
      });
      if (settingsData.logoUrl) setLogoImagePreview(settingsData.logoUrl);
    }
  }, [settingsData, resetSettings]);

  const staffStats = useMemo(() => {
    let doctors = 0;
    let admins = 0;
    for (const s of staffsList) {
      if (s.role === "doctor") doctors++;
      if (s.role === "admin" || s.role === "owner" || s.role === "superadmin") admins++;
    }
    return { total: staffsList.length, doctors, admins };
  }, [staffsList]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffsList.filter((s: any) => {
      if (roleFilter !== "ทั้งหมด" && (s.role || "customer") !== roleFilter) return false;
      if (!q) return true;
      return (
        String(s.name || s.displayName || "").toLowerCase().includes(q) ||
        String(s.email || "").toLowerCase().includes(q) ||
        String(s.phone || s.phoneNumber || "").toLowerCase().includes(q)
      );
    });
  }, [staffsList, staffSearch, roleFilter]);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoImageFile(file);
      setLogoImagePreview(URL.createObjectURL(file));
    }
  };

  const onSubmitSettings = async (data: ClinicSettingsFormValues) => {
    setIsSubmitting(true);
    setSaveSuccess(false);
    try {
      let logoUrl = data.logoUrl || "";
      if (logoImageFile) {
        const path = `settings/logo_${Date.now()}_${logoImageFile.name}`;
        logoUrl = await uploadImage(logoImageFile, path);
      }

      await setDoc(
        doc(db, "clinic_settings", "demo-clinic"),
        { ...data, logoUrl, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.clinicSettings });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onAddStaff = async (data: any) => {
    try {
      await addDoc(collection(db, "users"), {
        ...data,
        createdAt: new Date().toISOString(),
      });
      alert(
        `เพิ่มสิทธิ์ให้ ${data.email} แล้ว\nผู้ใช้นี้สามารถนำอีเมลไป "สมัครสมาชิก" เพื่อเข้าใช้งานระบบได้ทันที`
      );
      setShowAddStaffModal(false);
      resetStaff();
      refetchStaffs();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.doctors });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการเพิ่มพนักงาน");
    }
  };

  const openEditStaffModal = (staff: any) => {
    setEditingStaff(staff);
    setEditName(staff.name || staff.displayName || "");
    setEditEmail(staff.email || "");
    setEditPhone(staff.phone || staff.phoneNumber || "");
    setEditRole(staff.role || "customer");
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setIsSavingEdit(true);
    try {
      await updateDoc(doc(db, "users", editingStaff.id), {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        role: editRole,
        updatedAt: new Date().toISOString(),
      });
      setEditingStaff(null);
      refetchStaffs();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.doctors });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการแก้ไขข้อมูลพนักงาน");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleRoleChange = async (staffId: string, newRole: string) => {
    try {
      await updateDoc(doc(db, "users", staffId), { role: newRole });
      refetchStaffs();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.doctors });
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการเปลี่ยนตำแหน่ง");
    }
  };

  const handleDeleteStaff = async (staff: any) => {
    if (staff.email === user?.email) {
      alert("ไม่สามารถลบบัญชีของตัวเองได้");
      return;
    }
    if (window.confirm(`ต้องการลบสิทธิ์ของ "${staff.name || staff.email}" ใช่หรือไม่?`)) {
      try {
        await deleteDoc(doc(db, "users", staff.id));
        refetchStaffs();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.doctors });
      } catch (error) {
        console.error(error);
        alert("เกิดข้อผิดพลาดในการลบพนักงาน");
      }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 font-medium">
        กำลังตรวจสอบสิทธิ์...
      </div>
    );
  }

  if (user?.role !== "admin" && user?.role !== "owner" && user?.role !== "superadmin") {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center bg-slate-50">
        <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mb-4">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-lg font-bold text-slate-900">ไม่มีสิทธิ์เข้าถึง</h1>
        <p className="text-sm text-slate-500 mt-1">
          หน้านี้สงวนไว้สำหรับผู้ดูแลระบบเท่านั้น (Role: {user?.role || "ไม่มีสิทธิ์"})
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ตั้งค่าระบบ (Admin)"
        subtitle="จัดการข้อมูลองค์กร โลโก้คลินิก รายชื่อบุคลากร และสิทธิ์การเข้าถึง"
        actions={
          <button
            onClick={() => {
              setActiveTab("staff");
              setShowAddStaffModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            <span>เพิ่มพนักงานใหม่</span>
          </button>
        }
      >
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab("settings")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "settings"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Settings size={14} /> ตั้งค่าคลินิก
          </button>
          <button
            onClick={() => setActiveTab("staff")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "staff"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Users size={14} /> พนักงาน & สิทธิ์ ({staffStats.total})
          </button>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="บุคลากรทั้งหมด"
            value={`${staffStats.total} คน`}
            subtitle="บัญชีที่มีสิทธิ์เข้าใช้งาน"
            icon={Users}
            colorScheme="blue"
            onClick={() => setActiveTab("staff")}
          />
          <StatCard
            title="สัตวแพทย์ (Doctor)"
            value={`${staffStats.doctors} ท่าน`}
            subtitle="แสดงในตารางนัดและ OPD"
            icon={Stethoscope}
            colorScheme="mint"
            onClick={() => {
              setActiveTab("staff");
              setRoleFilter("doctor");
            }}
          />
          <StatCard
            title="ผู้ดูแลระบบ (Admin / Owner)"
            value={`${staffStats.admins} ท่าน`}
            subtitle="สิทธิ์ตั้งค่าระบบทั้งหมด"
            icon={ShieldCheck}
            colorScheme="orange"
            onClick={() => {
              setActiveTab("staff");
              setRoleFilter("admin");
            }}
          />
        </div>

        {/* TAB 1: Clinic Settings */}
        {activeTab === "settings" && (
          <form onSubmit={handleSubmitSettings(onSubmitSettings)}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 4 cols: Logo & Live Preview */}
              <div className="lg:col-span-4 space-y-5">
                <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Building2 size={16} className="text-mint-600" />
                    โลโก้ & ตัวอย่างการแสดงผล
                  </h2>

                  <div className="flex flex-col items-center">
                    <div
                      onClick={() => logoInputRef.current?.click()}
                      className="w-36 h-36 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors"
                    >
                      {logoImagePreview ? (
                        <img
                          src={logoImagePreview}
                          alt="Clinic Logo"
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <>
                          <Camera size={28} className="text-slate-400 mb-1.5" />
                          <span className="text-xs text-slate-500 font-medium">อัปโหลดโลโก้</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-2">
                      คลิกที่กรอบเพื่อเปลี่ยนโลโก้คลินิก (PNG / JPG)
                    </p>
                    <input
                      type="file"
                      ref={logoInputRef}
                      onChange={handleLogoChange}
                      accept="image/*"
                      className="hidden"
                    />
                  </div>

                  {/* Mini Preview Card */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      ตัวอย่างหัวเอกสาร / Sidebar
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {watchedName || "SmilePet Clinic"}
                    </p>
                    {watchedPhone && (
                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Phone size={12} className="text-slate-400" /> {watchedPhone}
                      </p>
                    )}
                    {watchedAddress && (
                      <p className="text-xs text-slate-500 flex items-start gap-1.5">
                        <MapPin size={12} className="text-slate-400 mt-0.5 shrink-0" />
                        <span>{watchedAddress}</span>
                      </p>
                    )}
                  </div>
                </section>
              </div>

              {/* Right 8 cols: Form Fields */}
              <div className="lg:col-span-8">
                <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-5">
                  <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">ข้อมูลทั่วไปคลินิก</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ข้อมูลนี้จะอัปเดตบนแถบเมนูและเอกสารทั้งหมดของระบบอัตโนมัติ
                      </p>
                    </div>
                    {saveSuccess && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200">
                        <CheckCircle2 size={14} /> บันทึกเรียบร้อยแล้ว
                      </span>
                    )}
                  </div>

                  {loadingSettings ? (
                    <div className="space-y-4 animate-pulse">
                      <div className="h-12 bg-slate-100 rounded-xl" />
                      <div className="h-12 bg-slate-100 rounded-xl" />
                      <div className="h-24 bg-slate-100 rounded-xl" />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            ชื่อคลินิก / โรงพยาบาลสัตว์
                          </label>
                          <input
                            type="text"
                            {...registerSettings("clinicName")}
                            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30 focus:border-mint-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            เบอร์โทรติดต่อ
                          </label>
                          <input
                            type="tel"
                            {...registerSettings("phone")}
                            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30 focus:border-mint-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          ที่อยู่คลินิก
                        </label>
                        <textarea
                          {...registerSettings("address")}
                          rows={4}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30 focus:border-mint-500 resize-none"
                        />
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex justify-end">
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-60 shadow-xs"
                        >
                          <Save size={16} />
                          {isSubmitting ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Staff Management */}
        {activeTab === "staff" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
              <SearchBar
                value={staffSearch}
                onChange={setStaffSearch}
                placeholder="ค้นหาชื่อหรืออีเมลพนักงาน..."
                className="flex-1 max-w-md"
              />
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                {[
                  { id: "ทั้งหมด", label: "ทั้งหมด" },
                  { id: "admin", label: "Admin" },
                  { id: "doctor", label: "Doctor" },
                  { id: "reception", label: "Reception" },
                  { id: "customer", label: "ผู้ใช้ทั่วไป" },
                ].map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRoleFilter(r.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      roleFilter === r.id
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              {loadingStaffs ? (
                <div className="p-4 space-y-3">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-50 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : filteredStaff.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-5">ชื่อ-สกุล</th>
                        <th className="py-3 px-4">อีเมล</th>
                        <th className="py-3 px-4">ตำแหน่ง (Role)</th>
                        <th className="py-3 px-5 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredStaff.map((staff: any) => {
                        const avatarUrl =
                          staff.photoURL ||
                          (staff.email && staff.email === user?.email ? user?.photoURL : null);
                        const displayName = staff.name || staff.displayName || "ไม่มีชื่อ";

                        return (
                        <tr key={staff.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                                  {(displayName || staff.email || "U").charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {displayName}
                                </p>
                                {staff.email === user?.email && (
                                  <span className="text-[10px] font-semibold text-mint-700">
                                    บัญชีของคุณ
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 text-xs">
                            {staff.email || staff.phoneNumber || staff.phone || "-"}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={staff.role || "customer"}
                              onChange={(e) => handleRoleChange(staff.id, e.target.value)}
                              disabled={Boolean(staff.email && staff.email === user?.email)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-mint-500 disabled:opacity-60 cursor-pointer"
                            >
                              <option value="customer">{ROLE_LABELS.customer}</option>
                              <option value="doctor">{ROLE_LABELS.doctor}</option>
                              <option value="admin">{ROLE_LABELS.admin}</option>
                              <option value="reception">{ROLE_LABELS.reception}</option>
                              <option value="staff">{ROLE_LABELS.staff}</option>
                              {staff.role === "owner" && (
                                <option value="owner">{ROLE_LABELS.owner}</option>
                              )}
                              {staff.role === "superadmin" && (
                                <option value="superadmin">{ROLE_LABELS.superadmin}</option>
                              )}
                            </select>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openEditStaffModal(staff)}
                                title="แก้ไขข้อมูลพนักงาน"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-blue-600 hover:text-white rounded-lg transition-colors"
                              >
                                <Edit3 size={13} /> แก้ไข
                              </button>
                              <button
                                onClick={() => handleDeleteStaff(staff)}
                                disabled={staff.email === user?.email}
                                title="ลบสิทธิ์พนักงาน"
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-slate-400">
                  ไม่พบรายชื่อพนักงานในเงื่อนไขที่เลือก
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Edit Staff Modal */}
      {editingStaff && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">แก้ไขข้อมูลพนักงาน</h3>
              <button
                onClick={() => setEditingStaff(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditStaff} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อ-สกุล <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                  placeholder="เช่น น.สพ.สมชาย"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                  placeholder="name@clinic.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทรศัพท์
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                  placeholder="08X-XXX-XXXX"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ตำแหน่ง (Role)
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  disabled={Boolean(editingStaff.email && editingStaff.email === user?.email)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30 disabled:opacity-60"
                >
                  <option value="customer">{ROLE_LABELS.customer}</option>
                  <option value="doctor">{ROLE_LABELS.doctor}</option>
                  <option value="admin">{ROLE_LABELS.admin}</option>
                  <option value="reception">{ROLE_LABELS.reception}</option>
                  <option value="staff">{ROLE_LABELS.staff}</option>
                  {editingStaff.role === "owner" && (
                    <option value="owner">{ROLE_LABELS.owner}</option>
                  )}
                  {editingStaff.role === "superadmin" && (
                    <option value="superadmin">{ROLE_LABELS.superadmin}</option>
                  )}
                </select>
                {editingStaff.email === user?.email && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    * ไม่สามารถเปลี่ยนตำแหน่งของบัญชีตัวเองได้
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-blue-600 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-60"
                >
                  <Save size={15} />
                  {isSavingEdit ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddStaffModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">เพิ่มพนักงานใหม่</h3>
              <button
                onClick={() => setShowAddStaffModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitStaff(onAddStaff)} className="p-5 space-y-4">
              <div className="bg-blue-50 text-blue-800 text-xs p-3 rounded-xl border border-blue-100">
                หลังจากเพิ่มสิทธิ์แล้ว พนักงานจะต้องใช้อีเมลนี้สมัครสมาชิกที่หน้าเข้าสู่ระบบ
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-สกุล</label>
                <input
                  type="text"
                  {...registerStaff("name", { required: true })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                  placeholder="เช่น น.สพ.สมชาย"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  {...registerStaff("email", { required: true })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                  placeholder="name@clinic.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ตำแหน่ง (Role)
                </label>
                <select
                  {...registerStaff("role")}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                >
                  <option value="doctor">สัตวแพทย์ (Doctor)</option>
                  <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                  <option value="reception">พนักงานต้อนรับ (Reception)</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStaff}
                  className="flex-1 bg-mint-600 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-mint-700 transition-colors disabled:opacity-60"
                >
                  {isSubmittingStaff ? "กำลังเพิ่ม..." : "เพิ่มพนักงาน"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
