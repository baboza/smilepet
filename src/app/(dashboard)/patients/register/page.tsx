"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, addDoc } from "firebase/firestore";
import {
  ArrowLeft,
  Save,
  Camera,
  User,
  Dog,
  Search,
  ChevronDown,
  UserPlus,
  Users,
} from "lucide-react";

import { uploadImage } from "@/lib/firebase/storage";
import { db } from "@/lib/firebase/config";
import { PageHeader } from "@/components/ui/PageHeader";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const registerFormSchema = z
  .object({
    isNewOwner: z.boolean().default(true),
    ownerId: z.string().optional(),
    name: z.string().optional(),
    phone: z.string().optional(),
    lineId: z.string().optional(),
    emergencyContact: z.string().optional(),
    address: z.string().optional(),
    petName: z.string().min(1, "กรุณาระบุชื่อสัตว์เลี้ยง"),
    petSpecies: z.string().min(1, "กรุณาระบุชนิด (เช่น สุนัข, แมว)"),
    petBreed: z.string().optional(),
    petBirthDate: z.string().optional(),
    petColor: z.string().optional(),
    petSex: z.string().optional(),
    petSterilization: z.string().optional(),
    petWeight: z.string().optional(),
    petPhotoUrl: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isNewOwner) {
      if (!data.name || data.name.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "ชื่อต้องมีอย่างน้อย 2 ตัวอักษร",
          path: ["name"],
        });
      }
      if (!data.phone || data.phone.trim().length < 9) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "เบอร์โทรศัพท์ไม่ถูกต้อง",
          path: ["phone"],
        });
      }
    } else if (!data.ownerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "กรุณาเลือกลูกค้าเดิม",
        path: ["ownerId"],
      });
    }
  });

export default function RegisterOwnerPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [petImageFile, setPetImageFile] = useState<File | null>(null);
  const [petImagePreview, setPetImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      isNewOwner: true,
      ownerId: "",
    },
  });

  const isNewOwner = watch("isNewOwner");
  const selectedOwnerId = watch("ownerId");

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const ownersList = directory?.owners || [];
  const selectedOwner = ownersList.find((o) => o.id === selectedOwnerId);

  const filteredOwners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ownersList.slice(0, 40);
    return ownersList
      .filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          (o.phone && o.phone.toLowerCase().includes(q))
      )
      .slice(0, 40);
  }, [ownersList, searchQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPetImageFile(file);
      setPetImagePreview(URL.createObjectURL(file));
    }
  };

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    try {
      let petPhotoUrl = "";
      if (petImageFile) {
        const path = `pets/${Date.now()}/profile_${petImageFile.name}`;
        petPhotoUrl = await uploadImage(petImageFile, path);
      }

      let finalOwnerId = data.ownerId;
      const nowIso = new Date().toISOString();

      if (data.isNewOwner) {
        const ownerDoc = await addDoc(collection(db, "owners"), {
          name: data.name.trim(),
          phone: data.phone.trim(),
          lineId: data.lineId || "",
          emergencyContact: data.emergencyContact || "",
          address: data.address || "",
          createdAt: nowIso,
        });
        finalOwnerId = ownerDoc.id;
      }

      await addDoc(collection(db, "pets"), {
        ownerId: finalOwnerId,
        name: data.petName.trim(),
        species: data.petSpecies,
        breed: data.petBreed || "",
        birthDate: data.petBirthDate || "",
        color: data.petColor || "",
        sex: data.petSex || "",
        sterilization: data.petSterilization || "",
        weight: data.petWeight || "",
        photoUrl: petPhotoUrl,
        createdAt: nowIso,
      });

      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.coreDirectory });
      router.push(`/patients/${finalOwnerId}`);
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ลงทะเบียนลูกค้า & สัตว์เลี้ยงใหม่"
        subtitle="เพิ่มทะเบียนเจ้าของใหม่ หรือเพิ่มสัตว์เลี้ยงเข้าในประวัติลูกค้าเดิม"
        actions={
          <>
            <Link
              href="/patients"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <ArrowLeft size={16} />
              <span>ย้อนกลับ</span>
            </Link>
            <button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors disabled:opacity-60"
            >
              <Save size={16} />
              <span>{isSubmitting ? "กำลังบันทึก..." : "บันทึกทะเบียน"}</span>
            </button>
          </>
        }
      >
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              setValue("isNewOwner", true);
              setValue("ownerId", "");
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              isNewOwner
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <UserPlus size={14} /> ลูกค้าใหม่
          </button>
          <button
            type="button"
            onClick={() => setValue("isNewOwner", false)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              !isNewOwner
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Users size={14} /> ลูกค้าเดิมเพิ่มสัตว์เลี้ยง
          </button>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5">
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 5 cols: Owner Information */}
            <div className="lg:col-span-5">
              <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
                  <User size={17} className="text-blue-600" />
                  <h2>{isNewOwner ? "ข้อมูลเจ้าของ (ลูกค้าใหม่)" : "เลือกลูกค้าเดิม"}</h2>
                </div>

                {isNewOwner ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ชื่อ-นามสกุล <span className="text-red-500">*</span>
                      </label>
                      <input
                        {...register("name")}
                        type="text"
                        placeholder="เช่น คุณสมหญิง ใจดี"
                        className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                          errors.name
                            ? "border-red-300 focus:ring-red-500/30"
                            : "border-slate-200 focus:ring-mint-500/30 focus:border-mint-500"
                        }`}
                      />
                      {errors.name && (
                        <p className="text-red-500 text-xs mt-1">{errors.name.message as string}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        เบอร์โทรศัพท์ <span className="text-red-500">*</span>
                      </label>
                      <input
                        {...register("phone")}
                        type="tel"
                        placeholder="08X-XXX-XXXX"
                        className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                          errors.phone
                            ? "border-red-300 focus:ring-red-500/30"
                            : "border-slate-200 focus:ring-mint-500/30 focus:border-mint-500"
                        }`}
                      />
                      {errors.phone && (
                        <p className="text-red-500 text-xs mt-1">{errors.phone.message as string}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          LINE ID
                        </label>
                        <input
                          {...register("lineId")}
                          type="text"
                          placeholder="@lineid"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          เบอร์ติดต่อฉุกเฉิน
                        </label>
                        <input
                          {...register("emergencyContact")}
                          type="text"
                          placeholder="ชื่อ / เบอร์สำรอง"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ที่อยู่
                      </label>
                      <textarea
                        {...register("address")}
                        rows={3}
                        placeholder="บ้านเลขที่ ตำบล อำเภอ จังหวัด..."
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30 resize-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3" ref={dropdownRef}>
                    <label className="block text-xs font-semibold text-slate-700">
                      ค้นหาลูกค้าเดิม <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div
                        className={`flex items-center justify-between w-full px-3.5 py-2.5 border rounded-xl bg-slate-50/70 cursor-pointer transition-colors ${
                          errors.ownerId ? "border-red-300" : "border-slate-200"
                        } ${isDropdownOpen ? "ring-2 ring-mint-500/30 border-mint-500 bg-white" : ""}`}
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      >
                        <span
                          className={`text-sm truncate ${
                            selectedOwner ? "text-slate-900 font-semibold" : "text-slate-400"
                          }`}
                        >
                          {selectedOwner
                            ? `${selectedOwner.name} (${selectedOwner.phone || "-"})`
                            : "พิมพ์ค้นหา หรือเลือกจากรายชื่อ..."}
                        </span>
                        <ChevronDown size={17} className="text-slate-400 shrink-0" />
                      </div>

                      {isDropdownOpen && (
                        <div className="absolute z-40 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                          <div className="sticky top-0 bg-white p-2 border-b border-slate-100">
                            <div className="relative">
                              <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                              <input
                                type="text"
                                autoFocus
                                placeholder="ค้นหาชื่อ หรือเบอร์โทร..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-500/30"
                              />
                            </div>
                          </div>
                          <ul className="py-1">
                            {filteredOwners.length > 0 ? (
                              filteredOwners.map((owner) => (
                                <li
                                  key={owner.id}
                                  onClick={() => {
                                    setValue("ownerId", owner.id, { shouldValidate: true });
                                    setIsDropdownOpen(false);
                                    setSearchQuery("");
                                  }}
                                  className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-mint-50 transition-colors ${
                                    selectedOwnerId === owner.id
                                      ? "bg-mint-50 text-mint-700 font-semibold"
                                      : "text-slate-700"
                                  }`}
                                >
                                  <span>{owner.name}</span>
                                  <span className="text-slate-400 text-xs ml-1.5">
                                    ({owner.phone || "-"})
                                  </span>
                                </li>
                              ))
                            ) : (
                              <li className="px-4 py-3 text-xs text-slate-400 text-center">
                                ไม่พบข้อมูลลูกค้า
                              </li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                    {errors.ownerId && (
                      <p className="text-red-500 text-xs">{errors.ownerId.message as string}</p>
                    )}

                    {selectedOwner && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1">
                        <p className="font-bold text-slate-900">{selectedOwner.name}</p>
                        <p className="text-slate-600">โทร: {selectedOwner.phone || "-"}</p>
                        {selectedOwner.address && (
                          <p className="text-slate-500">ที่อยู่: {selectedOwner.address}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Right 7 cols: Pet Information */}
            <div className="lg:col-span-7">
              <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
                  <Dog size={17} className="text-orange-500" />
                  <h2>ข้อมูลสัตว์เลี้ยงตัวใหม่</h2>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 pb-2">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="w-24 h-24 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors shrink-0"
                  >
                    {petImagePreview ? (
                      <img
                        src={petImagePreview}
                        alt="Pet Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        <Camera size={24} className="text-slate-400 mb-1" />
                        <span className="text-[11px] text-slate-500 font-medium">เพิ่มรูป</span>
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    accept="image/*"
                    className="hidden"
                  />

                  <div className="flex-1 w-full">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ชื่อสัตว์เลี้ยง <span className="text-red-500">*</span>
                    </label>
                    <input
                      {...register("petName")}
                      type="text"
                      placeholder="เช่น ถุงเงิน, มะลิ..."
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                        errors.petName
                          ? "border-red-300 focus:ring-red-500/30"
                          : "border-slate-200 focus:ring-orange-500/30 focus:border-orange-500"
                      }`}
                    />
                    {errors.petName && (
                      <p className="text-red-500 text-xs mt-1">{errors.petName.message as string}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ชนิด <span className="text-red-500">*</span>
                    </label>
                    <select
                      {...register("petSpecies")}
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 ${
                        errors.petSpecies
                          ? "border-red-300 focus:ring-red-500/30"
                          : "border-slate-200 focus:ring-orange-500/30"
                      }`}
                    >
                      <option value="">เลือก...</option>
                      <option value="สุนัข">สุนัข</option>
                      <option value="แมว">แมว</option>
                      <option value="กระต่าย">กระต่าย</option>
                      <option value="Exotic">Exotic</option>
                    </select>
                    {errors.petSpecies && (
                      <p className="text-red-500 text-xs mt-1">
                        {errors.petSpecies.message as string}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">พันธุ์</label>
                    <input
                      {...register("petBreed")}
                      type="text"
                      placeholder="เช่น ชิวาว่า, สก๊อตติชโฟลด์"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      วันเกิด (โดยประมาณ)
                    </label>
                    <input
                      {...register("petBirthDate")}
                      type="date"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">สีขน</label>
                    <input
                      {...register("petColor")}
                      type="text"
                      placeholder="เช่น ขาว-น้ำตาล, ส้ม"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">เพศ</label>
                    <select
                      {...register("petSex")}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    >
                      <option value="">เลือก...</option>
                      <option value="ผู้">ตัวผู้</option>
                      <option value="เมีย">ตัวเมีย</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      การทำหมัน
                    </label>
                    <select
                      {...register("petSterilization")}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    >
                      <option value="">เลือก...</option>
                      <option value="ยังไม่ทำ">ยังไม่ทำ</option>
                      <option value="ทำแล้ว">ทำแล้ว</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      น้ำหนัก (กิโลกรัม)
                    </label>
                    <input
                      {...register("petWeight")}
                      type="text"
                      placeholder="เช่น 4.5"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <Link
                    href="/patients"
                    className="px-4 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                  >
                    ยกเลิก
                  </Link>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors disabled:opacity-60"
                  >
                    <Save size={16} />
                    <span>{isSubmitting ? "กำลังบันทึก..." : "บันทึกข้อมูลทะเบียน"}</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
