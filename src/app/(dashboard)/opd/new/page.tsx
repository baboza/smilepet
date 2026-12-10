"use client";

import { useState, useRef, useEffect, Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, addDoc, doc, updateDoc, getDocs, query, where } from "firebase/firestore";
import {
  ArrowLeft,
  Save,
  Stethoscope,
  Activity,
  FileText,
  Pill,
  Search,
  ChevronDown,
  CheckCircle2,
  CalendarPlus,
  Home,
  Upload,
  X,
  FileImage,
  Microscope,
  Paperclip,
  ShoppingCart,
} from "lucide-react";

import { opdSchema } from "@/features/opd/schemas/opd";
import { db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { useAuth } from "@/features/auth/contexts/AuthContext";
import { PageHeader } from "@/components/ui/PageHeader";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

const CHIEF_COMPLAINTS = [
  "ซึม", "ไม่กินอาหาร", "อาเจียน", "ถ่ายเหลว", "ไอ", "จาม", "คัน",
  "มีไข้", "หายใจลำบาก", "เดินกะเผลก", "ชัก", "ปัสสาวะผิดปกติ",
];

const DIAGNOSIS_LIST = [
  "Healthy / Routine Care", "Parvovirus", "Pyometra", "Gastroenteritis", "URI", "Otitis",
  "Dermatitis", "CKD", "FIP", "FeLV", "FIV", "Diabetes",
];

const ATTACHMENT_CATEGORIES = [
  { value: "ค่าเลือด", label: "ผลตรวจเลือด (Blood Test)" },
  { value: "X-Ray", label: "ฟิล์ม X-Ray" },
  { value: "Ultrasound", label: "Ultrasound" },
  { value: "ผลแล็บอื่นๆ", label: "ผลแล็บ / เอกสารอื่นๆ" },
] as const;

interface PendingAttachment {
  id: string;
  file: File;
  previewUrl: string | null;
  category: string;
  title: string;
}

function OpdFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const initialPetId = searchParams.get("petId") || "";
  const linkedReceiptNumber = searchParams.get("receipt") || "";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [savedPetId, setSavedPetId] = useState("");
  const [savedOpdId, setSavedOpdId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [defaultCategory, setDefaultCategory] = useState<string>("ค่าเลือด");

  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(opdSchema),
    defaultValues: {
      petId: initialPetId,
      chiefComplaint: { items: [], others: "" },
      diagnosis: [],
    },
  });

  const { data: directory } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const petsList = useMemo(() => {
    if (!directory) return [];
    return directory.pets.map((p) => {
      const owner = directory.ownersMap.get(p.ownerId);
      return {
        id: p.id,
        name: p.name,
        species: p.species || "-",
        breed: p.breed || "-",
        weight: p.weight || "-",
        owner: owner?.name || "ไม่ระบุ",
        ownerId: owner?.id || "",
        phone: owner?.phone || "-",
        imageUrl: p.imageUrl || p.photoUrl || null,
      };
    });
  }, [directory]);

  const selectedPetId = watch("petId");
  const selectedPet = petsList.find((p) => p.id === selectedPetId);
  const filteredPets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return petsList;
    return petsList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.owner.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [petsList, searchQuery]);

  const watchCcItems = watch("chiefComplaint.items") || [];
  const watchDiagnosis = watch("diagnosis") || [];

  const toggleArrayItem = (
    field: "chiefComplaint.items" | "diagnosis",
    currentValues: string[],
    item: string
  ) => {
    if (currentValues.includes(item)) {
      setValue(
        field,
        currentValues.filter((v) => v !== item),
        { shouldDirty: true }
      );
    } else {
      setValue(field, [...currentValues, item], { shouldDirty: true });
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: PendingAttachment[] = Array.from(files).map((file) => {
      const isImage = file.type.startsWith("image/");
      return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: isImage ? URL.createObjectURL(file) : null,
        category: defaultCategory,
        title: file.name.replace(/\.[^/.]+$/, ""),
      };
    });

    setAttachments((prev) => [...prev, ...newItems]);
    e.target.value = "";
  };

  const updateAttachment = (id: string, patch: Partial<PendingAttachment>) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    try {
      const now = new Date();
      let uploadedAttachments: Array<{
        url: string;
        name: string;
        title: string;
        category: string;
        fileType: string;
      }> = [];

      if (attachments.length > 0) {
        setUploadProgressText(`กำลังอัปโหลดไฟล์ ${attachments.length} รายการ...`);
        uploadedAttachments = await Promise.all(
          attachments.map(async (item) => {
            const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
            const path = `opd_attachments/${data.petId}/${Date.now()}_${safeName}`;
            const url = await uploadImage(item.file, path);
            return {
              url,
              name: item.file.name,
              title: item.title.trim() || item.category,
              category: item.category,
              fileType: item.file.type || "application/octet-stream",
            };
          })
        );
      }

      let effectiveReceiptNumber = linkedReceiptNumber;
      if (!effectiveReceiptNumber) {
        const todayBkk = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);
        const billsSnap = await getDocs(
          query(collection(db, "linked_receipts"), where("petId", "==", data.petId))
        );
        const sameDayUnlinked = billsSnap.docs.find((d) => {
          const b = d.data();
          if (b.opdRecordId || b.groomingQueueId) return false;
          const bIso = b.receipt_date || b.linkedAt;
          if (!bIso) return false;
          const bDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(
            new Date(bIso)
          );
          return bDate === todayBkk;
        });
        if (sameDayUnlinked) {
          effectiveReceiptNumber = sameDayUnlinked.data().receipt_number || sameDayUnlinked.id;
        }
      }

      setUploadProgressText("กำลังบันทึกข้อมูล OPD...");
      const opdRef = await addDoc(collection(db, "opd_records"), {
        ...data,
        attachments: uploadedAttachments,
        doctorId: user?.uid || "unknown",
        date: now.toISOString().split("T")[0],
        createdAt: now.toISOString(),
        ...(effectiveReceiptNumber ? { receiptNumber: effectiveReceiptNumber } : {}),
      });

      if (effectiveReceiptNumber) {
        await updateDoc(doc(db, "linked_receipts", effectiveReceiptNumber), {
          opdRecordId: opdRef.id,
        });
      }

      if (data.nextAppointmentDate) {
        await addDoc(collection(db, "appointments"), {
          petId: data.petId,
          type: data.nextAppointmentReason || "นัดติดตามอาการ",
          date: data.nextAppointmentDate,
          time: "09:00",
          status: "pending",
          notes: "นัดหมายอัตโนมัติจากการบันทึกผลตรวจ OPD",
          createdAt: now.toISOString(),
          createdBy: user?.uid || "unknown",
        });
      }

      queryClient.invalidateQueries({ queryKey: ["opdRecords"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
      if (selectedPet?.ownerId) {
        queryClient.invalidateQueries({ queryKey: ["ownerProfile", selectedPet.ownerId] });
      }

      setSavedPetId(data.petId);
      setSavedOpdId(opdRef.id);
      setShowSuccessModal(true);
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล หรืออัปโหลดไฟล์");
    } finally {
      setIsSubmitting(false);
      setUploadProgressText("");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="บันทึกผลการตรวจ (OPD)"
        subtitle={
          selectedPet
            ? `ผู้ป่วย: ${selectedPet.name} (${selectedPet.species}) • เจ้าของ: ${selectedPet.owner}`
            : "เลือกผู้ป่วยและบันทึกอาการ การวินิจฉัย แผนการรักษา และไฟล์ผลตรวจ"
        }
        actions={
          <>
            <Link
              href={selectedPet?.ownerId ? `/patients/${selectedPet.ownerId}` : "/opd"}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <ArrowLeft size={16} />
              <span>ย้อนกลับ</span>
            </Link>
            <button
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors disabled:opacity-60"
            >
              <Save size={16} />
              <span>{isSubmitting ? uploadProgressText || "กำลังบันทึก..." : "บันทึกผลตรวจ"}</span>
            </button>
          </>
        }
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {linkedReceiptNumber && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-800">
            <span>
              กำลังเติมบันทึกอาการ / การวินิจฉัย / ผลแล็บ เชื่อมกับบิล <strong>#{linkedReceiptNumber}</strong> (จะรวมเป็นการ์ดเดียวในประวัติสัตว์เลี้ยง)
            </span>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column (7 cols): Patient + CC + PE + Diagnosis */}
          <div className="lg:col-span-7 space-y-5">
            {/* Patient Selection */}
            <section
              className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3"
              ref={dropdownRef}
            >
              <label className="block text-sm font-bold text-slate-900">
                สัตว์เลี้ยง (ผู้ป่วย) <span className="text-red-500">*</span>
              </label>

              <div className="relative">
                <div
                  className={`flex items-center justify-between w-full px-3.5 py-2.5 border rounded-xl bg-slate-50/70 cursor-pointer transition-colors ${
                    errors.petId ? "border-red-300" : "border-slate-200"
                  } ${isDropdownOpen ? "ring-2 ring-blue-500/30 border-blue-500 bg-white" : ""}`}
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedPet &&
                      (selectedPet.imageUrl ? (
                        <img
                          src={selectedPet.imageUrl}
                          alt={selectedPet.name}
                          className="w-7 h-7 object-cover rounded-full shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 bg-blue-50 rounded-full flex items-center justify-center text-xs shrink-0">
                          {selectedPet.species === "แมว" ? "🐱" : "🐶"}
                        </div>
                      ))}
                    <span
                      className={`text-sm truncate ${
                        selectedPet ? "text-slate-900 font-semibold" : "text-slate-400"
                      }`}
                    >
                      {selectedPet
                        ? `${selectedPet.name} (${selectedPet.species}) - เจ้าของ: ${selectedPet.owner}`
                        : "ค้นหาชื่อสัตว์เลี้ยง, เจ้าของ หรือเบอร์โทร..."}
                    </span>
                  </div>
                  <ChevronDown size={18} className="text-slate-400 shrink-0" />
                </div>

                {isDropdownOpen && (
                  <div className="absolute z-40 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                    <div className="sticky top-0 bg-white p-2 border-b border-slate-100">
                      <div className="relative">
                        <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          autoFocus
                          placeholder="ค้นหาชื่อสัตว์, เจ้าของ..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                    </div>
                    <ul className="py-1">
                      {filteredPets.length > 0 ? (
                        filteredPets.slice(0, 40).map((pet) => (
                          <li
                            key={pet.id}
                            onClick={() => {
                              setValue("petId", pet.id, { shouldValidate: true });
                              setIsDropdownOpen(false);
                              setSearchQuery("");
                            }}
                            className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-blue-50 transition-colors flex items-center gap-3 ${
                              selectedPetId === pet.id
                                ? "bg-blue-50 text-blue-700 font-semibold"
                                : "text-slate-700"
                            }`}
                          >
                            <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-sm shrink-0">
                              {pet.species === "แมว" ? "🐱" : "🐶"}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900">{pet.name}</span>
                              <span className="text-slate-500 text-xs ml-1.5">
                                ({pet.species}) • {pet.owner}
                              </span>
                            </div>
                          </li>
                        ))
                      ) : (
                        <li className="px-4 py-3 text-sm text-slate-400 text-center">
                          ไม่พบข้อมูลผู้ป่วย
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
              {errors.petId && (
                <p className="text-red-500 text-xs">{errors.petId.message as string}</p>
              )}
            </section>

            {/* 1. Chief Complaint */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Stethoscope size={17} className="text-blue-600" />
                <h2>อาการสำคัญ (Chief Complaint)</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {CHIEF_COMPLAINTS.map((item) => {
                  const isSelected = watchCcItems.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleArrayItem("chiefComplaint.items", watchCcItems, item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isSelected
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <input
                {...register("chiefComplaint.others")}
                type="text"
                placeholder="อาการอื่นๆ เพิ่มเติม..."
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-sm"
              />
            </section>

            {/* 2. Physical Exam */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Activity size={17} className="text-orange-500" />
                <h2>การตรวจร่างกาย (Physical Exam)</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Weight (kg) <span className="text-red-500">*</span>
                  </label>
                  <input
                    {...register("physicalExam.weight")}
                    type="number"
                    step="0.01"
                    placeholder="เช่น 4.5"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">General</label>
                  <select
                    {...register("physicalExam.general")}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  >
                    <option value="">เลือก...</option>
                    <option value="Bright">Bright</option>
                    <option value="Depressed">Depressed</option>
                    <option value="Coma">Coma</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Temp.</label>
                  <select
                    {...register("physicalExam.temperature")}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  >
                    <option value="">เลือก...</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700 mb-2.5">
                  Body System Abnormalities
                </label>
                <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                  {["Eye", "Ear", "Skin", "Lung", "Heart", "Abdomen", "Other"].map((sys) => (
                    <label
                      key={sys}
                      className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        {...register(`physicalExam.bodySystem.${sys as any}`)}
                        className="w-4 h-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                      />
                      {sys}
                    </label>
                  ))}
                </div>
                {watch("physicalExam.bodySystem.Other") && (
                  <input
                    {...register("physicalExam.bodySystem.OtherDetail")}
                    type="text"
                    placeholder="ระบุความผิดปกติอื่นๆ..."
                    className="w-full mt-3 px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50/70 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                )}
              </div>
            </section>

            {/* 3. Diagnosis */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <FileText size={17} className="text-purple-600" />
                <h2>การวินิจฉัย (Diagnosis)</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {DIAGNOSIS_LIST.map((item) => {
                  const isSelected = watchDiagnosis.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleArrayItem("diagnosis", watchDiagnosis, item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isSelected
                          ? "bg-purple-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <input
                {...register("diagnosisOthers")}
                type="text"
                placeholder="การวินิจฉัยอื่นๆ เพิ่มเติม..."
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50/70 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/30"
              />
            </section>
          </div>

          {/* Right Column (5 cols): Treatment + Blood/X-Ray Attachments + Follow-up */}
          <div className="lg:col-span-5 space-y-5">
            {/* 4. Treatment */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Pill size={17} className="text-mint-600" />
                <h2>การรักษา (Treatment Plan)</h2>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "Injection", label: "ฉีดยา" },
                  { id: "Fluid", label: "ให้น้ำเกลือ" },
                  { id: "Medication", label: "จ่ายยา" },
                  { id: "Xray", label: "เอกซเรย์" },
                  { id: "BloodChemistry", label: "ตรวจเลือด" },
                  { id: "Hospitalization", label: "แอดมิท" },
                ].map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      {...register(`treatment.${item.id as any}`)}
                      className="w-4 h-4 rounded border-slate-300 text-mint-600 focus:ring-mint-600"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-slate-800">
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            </section>

            {/* 5. Lab / Blood Test / X-Ray File Attachments */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <Microscope size={17} className="text-indigo-600" />
                  <h2>ไฟล์ผลตรวจเลือด / X-Ray / อื่นๆ</h2>
                </div>
                {attachments.length > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold bg-indigo-50 text-indigo-700 rounded-full">
                    {attachments.length} ไฟล์
                  </span>
                )}
              </div>

              {/* Quick Category Selector before upload */}
              <div className="flex flex-wrap gap-1.5">
                {ATTACHMENT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setDefaultCategory(cat.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                      defaultCategory === cat.value
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat.value}
                  </button>
                ))}
              </div>

              {/* Upload Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50/70 hover:bg-indigo-50/40 rounded-xl p-5 text-center cursor-pointer transition-all"
              >
                <Upload size={22} className="mx-auto text-indigo-500 mb-1.5" />
                <p className="text-xs font-semibold text-slate-700">
                  คลิกเพื่อเลือกไฟล์ ({defaultCategory})
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  รองรับรูปภาพ (JPG, PNG) และ PDF เลือกได้หลายไฟล์พร้อมกัน
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  onChange={handleFilesSelected}
                  className="hidden"
                />
              </div>

              {/* Attached Files Preview List */}
              {attachments.length > 0 && (
                <div className="space-y-2.5">
                  {attachments.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60"
                    >
                      {item.previewUrl ? (
                        <img
                          src={item.previewUrl}
                          alt={item.title}
                          className="w-14 h-14 object-cover rounded-lg border border-slate-200 shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-lg border border-slate-200 bg-indigo-50 text-indigo-600 flex flex-col items-center justify-center shrink-0">
                          <FileImage size={20} />
                          <span className="text-[9px] font-bold uppercase mt-0.5">
                            {item.file.name.split(".").pop() || "FILE"}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={item.category}
                            onChange={(e) =>
                              updateAttachment(item.id, { category: e.target.value })
                            }
                            className="text-[11px] font-semibold px-2 py-1 rounded-md border border-slate-200 bg-white text-indigo-700 focus:outline-none"
                          >
                            {ATTACHMENT_CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.value}
                              </option>
                            ))}
                          </select>
                          <span className="text-[11px] text-slate-400 truncate">
                            {(item.file.size / 1024).toFixed(0)} KB
                          </span>
                        </div>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateAttachment(item.id, { title: e.target.value })}
                          placeholder="ชื่อไฟล์ / หมายเหตุ..."
                          className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeAttachment(item.id)}
                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                        title="ลบไฟล์นี้"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 6. Follow-up Appointment */}
            <section className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-3.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <CalendarPlus size={17} className="text-blue-600" />
                <h2>นัดหมายติดตามอาการ (Follow-up)</h2>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันที่นัดหมายครั้งต่อไป
                  </label>
                  <input
                    type="date"
                    {...register("nextAppointmentDate")}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    * หากระบุวันที่ ระบบจะสร้างใบนัดหมายให้อัตโนมัติ
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เหตุผลการนัดหมาย / สิ่งที่ต้องทำ
                  </label>
                  <input
                    type="text"
                    {...register("nextAppointmentReason")}
                    placeholder="เช่น ดูแผล, ตรวจเลือดซ้ำ, ล้างแผล..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl border border-slate-200">
            <div className="w-14 h-14 bg-mint-50 text-mint-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={30} />
            </div>
            <h3 className="text-lg font-bold text-center text-slate-900 mb-1">
              บันทึกผลตรวจสำเร็จ
            </h3>
            <p className="text-xs text-center text-slate-500 mb-5">
              {attachments.length > 0
                ? `บันทึกข้อมูล OPD พร้อมแนบไฟล์ผลตรวจ ${attachments.length} ไฟล์เรียบร้อย`
                : "คุณต้องการทำรายการใดต่อ?"}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => router.push(`/pos?petId=${savedPetId}`)}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-mint-600 text-white text-sm font-semibold rounded-xl hover:bg-mint-700 transition-colors"
              >
                <ShoppingCart size={16} />
                คิดเงินต่อ (POS)
              </button>
              {!linkedReceiptNumber && savedPetId && (
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/pos?petId=${savedPetId}${savedOpdId ? `&opdId=${savedOpdId}` : ""}`
                    )
                  }
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-colors"
                >
                  <ShoppingCart size={16} />
                  ส่งคิดเงิน (POS)
                </button>
              )}
              {selectedPet?.ownerId && (
                <button
                  type="button"
                  onClick={() => router.push(`/patients/${selectedPet.ownerId}`)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
                >
                  <Paperclip size={16} />
                  ดูประวัติผู้ป่วย & ไฟล์ที่แนบ
                </button>
              )}
              <button
                type="button"
                onClick={() => router.push(`/appointments/new?petId=${savedPetId}`)}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-mint-50 text-mint-700 text-sm font-semibold rounded-xl hover:bg-mint-100 transition-colors"
              >
                <CalendarPlus size={16} />
                นัดหมายครั้งต่อไป
              </button>
              <button
                type="button"
                onClick={() => router.push("/admit")}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-orange-50 text-orange-700 text-sm font-semibold rounded-xl hover:bg-orange-100 transition-colors"
              >
                <Home size={16} />
                แอดมิท (Admit)
              </button>
            </div>

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="w-full mt-3 py-2 text-xs text-slate-500 font-semibold hover:bg-slate-50 rounded-xl transition-colors"
            >
              กลับหน้าหลัก
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NewOpdPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen text-slate-500 text-sm font-medium">
          กำลังโหลด...
        </div>
      }
    >
      <OpdFormContent />
    </Suspense>
  );
}
