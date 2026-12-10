import { db } from "@/lib/firebase/config";
import { collection, doc, getDoc, getDocs, orderBy, query, where } from "firebase/firestore";

export interface OwnerRecord {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  lineId?: string;
  photoUrl?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface PetRecord {
  id: string;
  ownerId: string;
  name: string;
  species?: string;
  breed?: string;
  sex?: string;
  sterilization?: string;
  status?: string;
  birthDate?: string;
  weight?: string;
  color?: string;
  photoUrl?: string;
  imageUrl?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface ClinicSettings {
  clinicName?: string;
  phone?: string;
  address?: string;
  logoUrl?: string;
  [key: string]: any;
}

export const QUERY_KEYS = {
  clinicSettings: ["clinicSettings"] as const,
  owners: ["shared-owners"] as const,
  pets: ["shared-pets"] as const,
  doctors: ["shared-doctors"] as const,
  coreDirectory: ["core-directory"] as const,
};

export async function fetchClinicSettings(): Promise<ClinicSettings | null> {
  const docSnap = await getDoc(doc(db, "clinic_settings", "demo-clinic"));
  if (!docSnap.exists()) return null;
  return docSnap.data() as ClinicSettings;
}

export async function fetchCoreDirectory() {
  const [ownersSnap, petsSnap] = await Promise.all([
    getDocs(query(collection(db, "owners"), orderBy("createdAt", "desc"))),
    getDocs(collection(db, "pets")),
  ]);

  const owners: OwnerRecord[] = ownersSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as any),
    name: (d.data() as any).name || "ไม่มีชื่อ",
    phone: (d.data() as any).phone || "",
    address: (d.data() as any).address || "",
  }));

  const pets: PetRecord[] = petsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as any),
    name: (d.data() as any).name || "ไม่ทราบชื่อ",
  }));

  const ownersMap = new Map<string, OwnerRecord>();
  for (const o of owners) ownersMap.set(o.id, o);

  const petsMap = new Map<string, PetRecord>();
  const petsByOwner = new Map<string, PetRecord[]>();
  for (const p of pets) {
    petsMap.set(p.id, p);
    if (p.ownerId) {
      const list = petsByOwner.get(p.ownerId);
      if (list) list.push(p);
      else petsByOwner.set(p.ownerId, [p]);
    }
  }

  return { owners, pets, ownersMap, petsMap, petsByOwner };
}

export async function fetchDoctorsMap() {
  const snap = await getDocs(query(collection(db, "users"), where("role", "==", "doctor")));
  const doctorsMap = new Map<string, any>();
  snap.docs.forEach((d) => {
    doctorsMap.set(d.id, { id: d.id, ...(d.data() as any) });
  });
  return doctorsMap;
}
