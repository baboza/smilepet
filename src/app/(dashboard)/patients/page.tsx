"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  Phone,
  MapPin,
  ChevronRight,
  User,
  ChevronLeft,
  Search,
  Users,
  Dog,
  Cat,
  PawPrint,
  Stethoscope,
  ArrowUpDown,
  Edit,
  LayoutGrid,
  List,
  ShoppingCart,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { useSearchStore } from "@/components/ui/GlobalSearchModal";
import { fetchCoreDirectory, QUERY_KEYS } from "@/lib/queries";

type SpeciesFilter = "ทั้งหมด" | "สุนัข" | "แมว" | "อื่นๆ";
type StatusFilter = "ทั้งหมด" | "มีชีวิต" | "เสียชีวิตแล้ว";
type ViewMode = "owners" | "pets";
type SortOption = "latest" | "name_asc" | "pets_desc";

export default function PatientsPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<ViewMode>("owners");
  const [searchQuery, setSearchQuery] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState<SpeciesFilter>("ทั้งหมด");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ทั้งหมด");
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const { openSearch } = useSearchStore();

  const { data: directory, isLoading } = useQuery({
    queryKey: QUERY_KEYS.coreDirectory,
    queryFn: fetchCoreDirectory,
  });

  const stats = useMemo(() => {
    const ownersCount = directory?.owners.length || 0;
    const pets = directory?.pets || [];
    let dogs = 0;
    let cats = 0;
    let others = 0;
    let deceased = 0;
    for (const p of pets) {
      if (p.status === "เสียชีวิตแล้ว") deceased++;
      if (p.species === "สุนัข") dogs++;
      else if (p.species === "แมว") cats++;
      else others++;
    }
    return {
      ownersCount,
      petsCount: pets.length,
      activePetsCount: pets.length - deceased,
      deceased,
      dogs,
      cats,
      others,
    };
  }, [directory]);

  const ownersWithPets = useMemo(() => {
    if (!directory) return [];
    return directory.owners.map((owner) => ({
      ...owner,
      pets: directory.petsByOwner.get(owner.id) || [],
    }));
  }, [directory]);

  const petsWithOwner = useMemo(() => {
    if (!directory) return [];
    return directory.pets.map((pet) => {
      const owner = directory.ownersMap.get(pet.ownerId);
      return {
        ...pet,
        ownerName: owner?.name || "ไม่ทราบชื่อเจ้าของ",
        ownerPhone: owner?.phone || "",
        ownerLineId: owner?.lineId || "",
      };
    });
  }, [directory]);

  const filteredOwners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = ownersWithPets.filter((owner) => {
      if (speciesFilter === "สุนัข" && !owner.pets.some((p) => p.species === "สุนัข")) return false;
      if (speciesFilter === "แมว" && !owner.pets.some((p) => p.species === "แมว")) return false;
      if (
        speciesFilter === "อื่นๆ" &&
        !owner.pets.some((p) => p.species !== "สุนัข" && p.species !== "แมว")
      ) {
        return false;
      }

      if (statusFilter === "มีชีวิต" && !owner.pets.some((p) => p.status !== "เสียชีวิตแล้ว")) {
        return false;
      }
      if (
        statusFilter === "เสียชีวิตแล้ว" &&
        !owner.pets.some((p) => p.status === "เสียชีวิตแล้ว")
      ) {
        return false;
      }

      if (!q) return true;
      return (
        owner.name.toLowerCase().includes(q) ||
        (owner.phone && owner.phone.toLowerCase().includes(q)) ||
        (owner.address && owner.address.toLowerCase().includes(q)) ||
        (owner.lineId && owner.lineId.toLowerCase().includes(q)) ||
        owner.pets.some(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.species && p.species.toLowerCase().includes(q)) ||
            (p.breed && p.breed.toLowerCase().includes(q))
        )
      );
    });

    if (sortBy === "name_asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "th"));
    }
    if (sortBy === "pets_desc") {
      return [...list].sort((a, b) => b.pets.length - a.pets.length);
    }
    return list;
  }, [ownersWithPets, searchQuery, speciesFilter, statusFilter, sortBy]);

  const filteredPets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = petsWithOwner.filter((pet) => {
      if (speciesFilter === "สุนัข" && pet.species !== "สุนัข") return false;
      if (speciesFilter === "แมว" && pet.species !== "แมว") return false;
      if (speciesFilter === "อื่นๆ" && (pet.species === "สุนัข" || pet.species === "แมว")) {
        return false;
      }

      if (statusFilter === "มีชีวิต" && pet.status === "เสียชีวิตแล้ว") return false;
      if (statusFilter === "เสียชีวิตแล้ว" && pet.status !== "เสียชีวิตแล้ว") return false;

      if (!q) return true;
      return (
        (pet.name || "").toLowerCase().includes(q) ||
        (pet.species || "").toLowerCase().includes(q) ||
        (pet.breed || "").toLowerCase().includes(q) ||
        pet.ownerName.toLowerCase().includes(q) ||
        pet.ownerPhone.toLowerCase().includes(q)
      );
    });

    if (sortBy === "name_asc") {
      return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", "th"));
    }
    return list;
  }, [petsWithOwner, searchQuery, speciesFilter, statusFilter, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewMode, searchQuery, speciesFilter, statusFilter, sortBy, itemsPerPage]);

  const activeListLength = viewMode === "owners" ? filteredOwners.length : filteredPets.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / itemsPerPage));
  const paginatedOwners = filteredOwners.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const paginatedPets = filteredPets.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="ทะเบียนลูกค้า & สัตว์ป่วย"
        subtitle="ค้นหา จัดการแฟ้มประวัติเจ้าของและสัตว์เลี้ยงในระบบ"
        actions={
          <>
            <button
              onClick={openSearch}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl"
            >
              <Search size={15} /> ค้นหาด่วน
            </button>
            <Link
              href="/opd/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <Stethoscope size={16} className="text-blue-600" />
              <span>สร้าง OPD</span>
            </Link>
            <Link
              href="/patients/register"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-sm transition-colors"
            >
              <UserPlus size={16} />
              <span>ลงทะเบียนลูกค้าใหม่</span>
            </Link>
          </>
        }
      >
        {/* View Mode + Search + Filter Toolbar */}
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="ค้นหาชื่อเจ้าของ, เบอร์โทร, LINE, ชื่อสัตว์ หรือสายพันธุ์..."
              className="flex-1 max-w-xl"
            />

            <div className="flex flex-wrap items-center gap-2">
              {/* View Switcher */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setViewMode("owners")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === "owners"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <List size={14} /> รายชื่อเจ้าของ
                </button>
                <button
                  onClick={() => setViewMode("pets")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === "pets"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <LayoutGrid size={14} /> รายชื่อสัตว์เลี้ยง
                </button>
              </div>

              {/* Sort Select */}
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                <ArrowUpDown size={13} className="text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="text-xs font-semibold text-slate-700 bg-transparent outline-none cursor-pointer"
                >
                  <option value="latest">เรียงตามล่าสุด</option>
                  <option value="name_asc">ชื่อ ก–ฮ</option>
                  {viewMode === "owners" && <option value="pets_desc">สัตว์เลี้ยงมากสุด</option>}
                </select>
              </div>
            </div>
          </div>

          {/* Species + Pet Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(["ทั้งหมด", "สุนัข", "แมว", "อื่นๆ"] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeciesFilter(sp)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    speciesFilter === sp
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(["ทั้งหมด", "มีชีวิต", "เสียชีวิตแล้ว"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === st
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {st === "มีชีวิต" ? "ยังมีชีวิต" : st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Compact KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="ลูกค้า (เจ้าของ)"
            value={isLoading ? "-" : stats.ownersCount.toLocaleString()}
            subtitle="รายชื่อทั้งหมดในระบบ"
            icon={Users}
            colorScheme="blue"
            onClick={() => setViewMode("owners")}
          />
          <StatCard
            title="สัตว์เลี้ยงทั้งหมด"
            value={isLoading ? "-" : stats.petsCount.toLocaleString()}
            subtitle={
              stats.deceased > 0
                ? `ยังมีชีวิต ${stats.activePetsCount} • เสียชีวิต ${stats.deceased}`
                : "สัตว์ป่วยที่ลงทะเบียน"
            }
            icon={PawPrint}
            colorScheme="mint"
            onClick={() => setViewMode("pets")}
          />
          <StatCard
            title="สุนัข"
            value={isLoading ? "-" : stats.dogs.toLocaleString()}
            subtitle={
              stats.petsCount
                ? `${Math.round((stats.dogs / stats.petsCount) * 100)}% ของทั้งหมด`
                : "-"
            }
            icon={Dog}
            colorScheme="orange"
            onClick={() => setSpeciesFilter(speciesFilter === "สุนัข" ? "ทั้งหมด" : "สุนัข")}
          />
          <StatCard
            title="แมว & อื่นๆ"
            value={isLoading ? "-" : `${stats.cats.toLocaleString()}`}
            subtitle={stats.others > 0 ? `อื่นๆ อีก ${stats.others} ตัว` : "ทั้งหมดในระบบ"}
            icon={Cat}
            colorScheme="purple"
            onClick={() => setSpeciesFilter(speciesFilter === "แมว" ? "ทั้งหมด" : "แมว")}
          />
        </div>

        {/* Directory Content */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : activeListLength > 0 ? (
          <>
            {viewMode === "owners" ? (
              <>
                {/* Desktop Owners Table */}
                <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          <th className="py-3 px-5 w-[24%]">เจ้าของ (Owner)</th>
                          <th className="py-3 px-4 w-[15%]">ช่องทางติดต่อ</th>
                          <th className="py-3 px-4 w-[31%]">สัตว์เลี้ยงในดูแล</th>
                          <th className="py-3 px-4 w-[16%]">ที่อยู่</th>
                          <th className="py-3 px-5 text-right w-[14%]">ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {paginatedOwners.map((owner) => {
                          const visiblePets = owner.pets.slice(0, 5);
                          const hiddenCount = owner.pets.length - visiblePets.length;

                          return (
                            <tr
                              key={owner.id}
                              onClick={() => router.push(`/patients/${owner.id}`)}
                              className="hover:bg-slate-50/90 transition-colors group cursor-pointer"
                            >
                              <td className="py-3.5 px-5">
                                <div className="flex items-center gap-3 min-w-0">
                                  {owner.photoUrl ? (
                                    <img
                                      src={owner.photoUrl}
                                      alt={owner.name}
                                      className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-9 h-9 rounded-xl bg-mint-50 text-mint-700 border border-mint-100 flex items-center justify-center font-bold text-xs shrink-0">
                                      {owner.name.charAt(0)}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 group-hover:text-mint-700 transition-colors truncate">
                                      {owner.name}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      {owner.pets.length} ตัว
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td
                                className="py-3.5 px-4 whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {owner.phone ? (
                                  <a
                                    href={`tel:${owner.phone}`}
                                    className="inline-flex items-center gap-1.5 text-slate-700 hover:text-mint-700 font-medium tabular-nums text-xs"
                                  >
                                    <Phone size={12} className="text-slate-400" />
                                    {owner.phone}
                                  </a>
                                ) : (
                                  <span className="text-xs text-slate-400">-</span>
                                )}
                                {owner.lineId && owner.lineId !== "-" && (
                                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                    LINE: {owner.lineId}
                                  </p>
                                )}
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex flex-wrap gap-1.5">
                                  {visiblePets.length > 0 ? (
                                    <>
                                      {visiblePets.map((pet) => (
                                        <span
                                          key={pet.id}
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                                            pet.status === "เสียชีวิตแล้ว"
                                              ? "bg-slate-200/70 text-slate-500 border-slate-300/80"
                                              : "bg-slate-100/90 text-slate-800 border-slate-200/60"
                                          }`}
                                        >
                                          {pet.imageUrl || pet.photoUrl ? (
                                            <img
                                              src={pet.imageUrl || pet.photoUrl}
                                              alt={pet.name}
                                              className={`w-4 h-4 rounded-full object-cover ${
                                                pet.status === "เสียชีวิตแล้ว" ? "grayscale" : ""
                                              }`}
                                            />
                                          ) : (
                                            <span>{pet.species === "แมว" ? "🐱" : "🐶"}</span>
                                          )}
                                          <span>{pet.name}</span>
                                          {pet.status === "เสียชีวิตแล้ว" && (
                                            <span className="text-[10px] font-semibold text-slate-500">
                                              (เสียชีวิต)
                                            </span>
                                          )}
                                        </span>
                                      ))}
                                      {hiddenCount > 0 && (
                                        <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-bold bg-mint-50 text-mint-700 border border-mint-200/60">
                                          +{hiddenCount} ตัว
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      ยังไม่มีสัตว์เลี้ยง
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                                {owner.address && owner.address !== "-" ? owner.address : "-"}
                              </td>

                              <td
                                className="py-3.5 px-5 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  {owner.pets[0] && (
                                    <Link
                                      href={`/opd/new?petId=${owner.pets[0].id}`}
                                      title={`สร้าง OPD ให้ ${owner.pets[0].name}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                                    >
                                      <Stethoscope size={13} />
                                      <span>OPD</span>
                                    </Link>
                                  )}
                                  <Link
                                    href={`/patients/${owner.id}/edit`}
                                    title="แก้ไขข้อมูลเจ้าของ"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                  >
                                    <Edit size={14} />
                                  </Link>
                                  <Link
                                    href={`/patients/${owner.id}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-mint-600 hover:text-white transition-colors"
                                  >
                                    แฟ้ม <ChevronRight size={13} />
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Owners Card List */}
                <div className="md:hidden space-y-2.5">
                  {paginatedOwners.map((owner) => {
                    const visiblePets = owner.pets.slice(0, 4);
                    const hiddenCount = owner.pets.length - visiblePets.length;

                    return (
                      <Link
                        href={`/patients/${owner.id}`}
                        key={owner.id}
                        className="bg-white p-4 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3 active:scale-[0.99] transition-all"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-900 text-sm truncate">
                              {owner.name}
                            </p>
                            <span className="text-[11px] font-semibold text-mint-700 bg-mint-50 px-1.5 py-0.5 rounded shrink-0">
                              {owner.pets.length} ตัว
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Phone size={12} /> {owner.phone || "-"}
                            </span>
                            {owner.address && owner.address !== "-" && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin size={12} /> {owner.address}
                              </span>
                            )}
                          </div>
                          {visiblePets.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {visiblePets.map((p) => (
                                <span
                                  key={p.id}
                                  className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium ${
                                    p.status === "เสียชีวิตแล้ว"
                                      ? "bg-slate-200/80 text-slate-500"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {p.imageUrl || p.photoUrl ? (
                                    <img
                                      src={p.imageUrl || p.photoUrl}
                                      alt={p.name}
                                      className={`w-3.5 h-3.5 rounded-full object-cover ${
                                        p.status === "เสียชีวิตแล้ว" ? "grayscale" : ""
                                      }`}
                                    />
                                  ) : (
                                    <span>{p.species === "แมว" ? "🐱" : "🐶"}</span>
                                  )}
                                  {p.name}
                                </span>
                              ))}
                              {hiddenCount > 0 && (
                                <span className="text-[11px] font-bold bg-mint-50 text-mint-700 px-2 py-0.5 rounded-md">
                                  +{hiddenCount} ตัว
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <ChevronRight size={18} className="text-slate-300 shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Pets Grid View (Direct Pet Search, Photo, Edit & Quick Actions) */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {paginatedPets.map((pet) => {
                  const isDeceased = pet.status === "เสียชีวิตแล้ว";
                  return (
                    <div
                      key={pet.id}
                      onClick={() =>
                        router.push(pet.ownerId ? `/patients/${pet.ownerId}` : "/patients")
                      }
                      className="bg-white rounded-2xl border border-slate-200/80 hover:border-mint-300 p-4 space-y-3 transition-all cursor-pointer group"
                    >
                      <div className="flex items-start gap-3.5">
                        {pet.imageUrl || pet.photoUrl ? (
                          <img
                            src={pet.imageUrl || pet.photoUrl}
                            alt={pet.name}
                            className={`w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0 ${
                              isDeceased ? "grayscale" : ""
                            }`}
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-2xl shrink-0">
                            {pet.species === "แมว" ? "🐱" : "🐶"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-mint-700 truncate">
                              {pet.name}
                            </h3>
                            {isDeceased && (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded-full">
                                เสียชีวิตแล้ว
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {pet.species || "-"}
                            {pet.breed && pet.breed !== "-" ? ` • ${pet.breed}` : ""}
                          </p>
                          <p className="text-xs text-slate-600 truncate mt-1">
                            เจ้าของ: <span className="font-semibold">{pet.ownerName}</span>
                          </p>
                          {pet.ownerPhone && (
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              {pet.ownerPhone}
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1.5 pt-2.5 border-t border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/opd/new?petId=${pet.id}`}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white transition-colors"
                        >
                          <Stethoscope size={13} /> OPD
                        </Link>
                        <Link
                          href={`/pos?petId=${pet.id}`}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold text-mint-700 bg-mint-50 hover:bg-mint-600 hover:text-white transition-colors"
                        >
                          <ShoppingCart size={13} /> คิดเงิน
                        </Link>
                        <Link
                          href={`/patients/pet/${pet.id}/edit`}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-600 hover:text-white transition-colors"
                        >
                          <Edit size={13} /> แก้ไข
                        </Link>
                        <Link
                          href={pet.ownerId ? `/patients/${pet.ownerId}` : "/patients"}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-800 hover:text-white transition-colors"
                        >
                          แฟ้ม <ChevronRight size={13} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer Pagination Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200/80 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  แสดง {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, activeListLength)} จาก{" "}
                  <strong className="text-slate-900">{activeListLength}</strong>{" "}
                  {viewMode === "owners" ? "เจ้าของ" : "ตัว"}
                </span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="hidden sm:inline-block border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium text-slate-700 bg-slate-50 outline-none"
                >
                  <option value={20}>20 / หน้า</option>
                  <option value={50}>50 / หน้า</option>
                  <option value={100}>100 / หน้า</option>
                </select>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 font-medium"
                  >
                    <ChevronLeft size={14} /> ก่อนหน้า
                  </button>
                  <span className="px-2.5 font-semibold text-slate-900 tabular-nums">
                    หน้า {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 font-medium"
                  >
                    ถัดไป <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 py-14 text-center">
            <User size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ไม่พบข้อมูลลูกค้าหรือสัตว์เลี้ยง</p>
            <p className="text-xs text-slate-400 mt-1">ลองค้นหาด้วยคำอื่น หรือลงทะเบียนลูกค้าใหม่</p>
          </div>
        )}
      </div>
    </div>
  );
}
