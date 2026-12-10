"use client";

import { useState } from "react";
import { ArrowLeft, Search, Plus, Save, Home } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { db } from "@/lib/firebase/config";
import { collection, getDocs, addDoc, updateDoc, doc, query, where } from "firebase/firestore";

const getLocalDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split("T")[0];
};

export default function NewAdmitPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPet, setSelectedPet] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [linkHotel, setLinkHotel] = useState(true);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      cageNumber: "",
      symptoms: "",
      medications: "",
      dailyBoardingRate: "300",
      expectedCheckOut: "",
      food: "",
    }
  });

  const { data: searchResults, isLoading: isSearching } = useQuery({
    queryKey: ["searchPetsAdmit", searchQuery],
    queryFn: async () => {
      if (searchQuery.length < 2) return [];
      
      const petsSnap = await getDocs(collection(db, "pets"));
      const ownersSnap = await getDocs(collection(db, "owners"));
      
      const ownersList = ownersSnap.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as any));
      
      return petsSnap.docs
        .map(doc => {
          const data = doc.data() as any;
          const owner = ownersList.find((o: any) => o.id === data.ownerId);
          return { id: doc.id, ...data, ownerName: owner?.name || "ไม่ทราบชื่อ" };
        })
        .filter((pet: any) => 
          // filter ONLY cats as per requirement
          pet.species === "แมว" &&
          (pet.name.includes(searchQuery) || pet.ownerName.includes(searchQuery))
        );
    },
    enabled: searchQuery.length >= 2
  });

  const onSubmit = async (data: any) => {
    if (!selectedPet) {
      alert("กรุณาเลือกแมวที่ต้องการแอดมิท");
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const today = getLocalDate();
      let hotelBookingId: string | null = null;

      if (linkHotel) {
        // Check if this pet already has an active hotel booking
        const activeHotelSnap = await getDocs(
          query(
            collection(db, "hotel_bookings"),
            where("petId", "==", selectedPet.id),
            where("status", "==", "เช็คอินแล้ว")
          )
        );

        if (!activeHotelSnap.empty) {
          hotelBookingId = activeHotelSnap.docs[0].id;
        } else {
          const hotelDoc = await addDoc(collection(db, "hotel_bookings"), {
            petId: selectedPet.id,
            roomNumber: data.cageNumber || "Admit",
            checkIn: today,
            checkOut: data.expectedCheckOut || "",
            food: data.food || "",
            medicine: data.medications || "",
            medTime: "",
            dailyRate: Number(data.dailyBoardingRate) || 0,
            isAdmitLinked: true,
            status: "เช็คอินแล้ว",
            createdAt: now.toISOString(),
          });
          hotelBookingId = hotelDoc.id;
        }
      }

      const admitDoc = await addDoc(collection(db, "admit_records"), {
        petId: selectedPet.id,
        cageNumber: data.cageNumber,
        symptoms: data.symptoms,
        medications: data.medications,
        admitDate: today,
        expectedCheckOut: data.expectedCheckOut || "",
        dailyBoardingRate: Number(data.dailyBoardingRate) || 0,
        hotelBookingId,
        status: "กำลังรักษา",
        createdAt: now.toISOString(),
      });

      if (hotelBookingId) {
        await updateDoc(doc(db, "hotel_bookings", hotelBookingId), {
          admitId: admitDoc.id,
          isAdmitLinked: true,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["admitRecords"] });
      queryClient.invalidateQueries({ queryKey: ["hotelCats"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-operational"] });
      alert(linkHotel ? "รับแอดมิทและเชื่อมรายการฝากเลี้ยงเรียบร้อยแล้ว" : "รับแอดมิทเรียบร้อยแล้ว");
      router.push("/admit");
    } catch (error) {
      console.error(error);
      alert("เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 pb-20">
      
      {/* Top App Bar */}
      <div className="bg-white px-4 py-4 shadow-sm sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admit" className="p-2 -ml-2 rounded-full hover:bg-gray-100 text-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-lg font-bold text-gray-900">รับแอดมิท (Admit แมว)</h1>
        </div>
      </div>

      <div className="p-4 space-y-6">
        
        {/* Step 1: Select Pet */}
        <section className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
          <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs">1</span>
            เลือกแมวป่วย
          </h2>

          {!selectedPet ? (
            <div className="space-y-4">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search size={18} className="text-gray-400" />
                </div>
                <input
                  type="text"
                  className="block w-full pl-10 pr-3 py-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors"
                  placeholder="ค้นหาชื่อแมว หรือ เจ้าของ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {searchQuery.length > 0 && searchQuery.length < 2 && (
                <p className="text-xs text-gray-500 text-center py-2">พิมพ์อย่างน้อย 2 ตัวอักษรเพื่อค้นหา</p>
              )}

              {isSearching ? (
                <div className="flex justify-center py-4"><div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div></div>
              ) : searchResults && searchResults.length > 0 ? (
                <div className="space-y-2 mt-2 max-h-60 overflow-y-auto">
                  {searchResults.map((pet: any) => (
                    <div 
                      key={pet.id}
                      onClick={() => setSelectedPet(pet)}
                      className="p-3 border border-gray-100 rounded-xl hover:bg-red-50 hover:border-red-200 cursor-pointer transition-colors flex items-center gap-3"
                    >
                      {pet.imageUrl ? (
                        <img src={pet.imageUrl} alt={pet.name} className="w-10 h-10 object-cover rounded-full shadow-sm" />
                      ) : (
                        <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-xl">🐱</div>
                      )}
                      <div>
                        <p className="font-bold text-gray-900 text-sm">{pet.name}</p>
                        <p className="text-xs text-gray-500 font-medium">เจ้าของ: {pet.ownerName}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : searchQuery.length >= 2 ? (
                <div className="text-center py-4 space-y-3">
                  <p className="text-sm text-gray-500 font-bold">ไม่พบข้อมูลแมว</p>
                  <Link href="/patients/register" className="inline-flex items-center gap-2 text-sm text-blue-600 bg-blue-50 px-4 py-2 rounded-full font-bold">
                    <Plus size={16} /> ลงทะเบียนลูกค้าใหม่
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 bg-red-50 border border-red-100 rounded-xl">
              <div className="flex items-center gap-3">
                {selectedPet.imageUrl ? (
                  <img src={selectedPet.imageUrl} alt={selectedPet.name} className="w-12 h-12 object-cover rounded-full shadow-sm" />
                ) : (
                  <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-2xl shadow-sm">🐱</div>
                )}
                <div>
                  <p className="font-bold text-red-900">{selectedPet.name}</p>
                  <p className="text-xs text-red-700 font-medium">เจ้าของ: {selectedPet.ownerName}</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setSelectedPet(null);
                  setSearchQuery("");
                }}
                className="text-xs font-bold text-red-600 bg-white px-3 py-1.5 rounded-full shadow-sm hover:bg-red-50 transition-colors"
              >
                เปลี่ยน
              </button>
            </div>
          )}
        </section>

        {/* Step 2: Admit Details */}
        {selectedPet && (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <section className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <h2 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs">2</span>
                รายละเอียดการแอดมิท
              </h2>

              <div>
                <label className="block text-sm font-bold text-gray-800 mb-1">หมายเลขกรง / ห้อง</label>
                <input 
                  type="text"
                  {...register("cageNumber", { required: true })}
                  className="w-full p-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors"
                  placeholder="เช่น กรง A1"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-800 mb-1">อาการสำคัญ / ข้อควรระวัง</label>
                <textarea 
                  {...register("symptoms", { required: true })}
                  rows={3}
                  className="w-full p-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors resize-none"
                  placeholder="เช่น ซึม ไม่กินอาหาร ระวังดุ"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-800 mb-1">ยาที่ต้องให้ / การรักษา (ถ้ามี)</label>
                <textarea 
                  {...register("medications")}
                  rows={2}
                  className="w-full p-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors resize-none"
                  placeholder="เช่น ให้น้ำเกลือ, ป้อนยาฆ่าเชื้อเช้า-เย็น, ฉีดยา GS"
                />
              </div>
            </section>

            {/* Step 3: Link with Boarding / Hotel */}
            <section className="bg-white p-5 rounded-2xl shadow-sm border border-orange-100 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Home size={18} className="text-orange-500" />
                  <div>
                    <h2 className="font-bold text-gray-900 text-sm">เชื่อมรายการฝากเลี้ยง (คิดค่าฝาก)</h2>
                    <p className="text-xs text-gray-500">สร้าง/เชื่อมรายการในหน้าฝากเลี้ยงแมวเพื่อคิดค่าฝากเลี้ยงและบันทึกอาการรายวัน</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={linkHotel}
                  onChange={(e) => setLinkHotel(e.target.checked)}
                  className="w-5 h-5 accent-orange-600 rounded cursor-pointer"
                />
              </div>

              {linkHotel && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">ค่าฝากเลี้ยง / วัน (บาท)</label>
                    <input
                      type="number"
                      {...register("dailyBoardingRate")}
                      className="w-full p-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                      placeholder="300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">วันคาดว่าจะกลับบ้าน (ไม่บังคับ)</label>
                    <input
                      type="date"
                      {...register("expectedCheckOut")}
                      className="w-full p-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1">อาหาร / หมายเหตุการฝากเลี้ยง (ถ้ามี)</label>
                    <input
                      type="text"
                      {...register("food")}
                      className="w-full p-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                      placeholder="เช่น อาหารของเจ้าของ, ทานวันละ 2 มื้อ"
                    />
                  </div>
                </div>
              )}
            </section>

            <button 
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 bg-red-600 text-white font-bold py-4 rounded-xl hover:bg-red-700 active:scale-[0.98] transition-all shadow-sm disabled:opacity-70 mt-6"
            >
              {isSubmitting ? "กำลังบันทึก..." : <><Save size={20} /> บันทึกการแอดมิท</>}
            </button>
          </form>
        )}

      </div>
    </div>
  );
}
