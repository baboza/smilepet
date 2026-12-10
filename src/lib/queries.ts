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
  petPreventionAlerts: ["pet-prevention-alerts"] as const,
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

export interface PetPreventionAlertItem {
  label: string;
  dueDate: string;
  diffDays: number; // > 0 means overdue by N days; <= 0 means due in |N| days
}

export interface PetPreventionAlert {
  vaccine?: PetPreventionAlertItem;
  parasite?: PetPreventionAlertItem;
}

export async function fetchPetPreventionAlerts(): Promise<Map<string, PetPreventionAlert>> {
  const [vacSnap, paraSnap] = await Promise.all([
    getDocs(collection(db, "vaccinations")),
    getDocs(collection(db, "parasite_preventions")),
  ]);

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() + 14);

  const latestVac = new Map<string, any>();
  for (const d of vacSnap.docs) {
    const v = d.data() as any;
    if (!v.petId || !v.nextAppointmentDate) continue;
    const prev = latestVac.get(v.petId);
    if (!prev || String(v.date || "").localeCompare(String(prev.date || "")) >= 0) {
      latestVac.set(v.petId, v);
    }
  }

  const latestPara = new Map<string, any>();
  for (const d of paraSnap.docs) {
    const p = d.data() as any;
    if (!p.petId || !p.nextAppointmentDate) continue;
    const prev = latestPara.get(p.petId);
    if (!prev || String(p.date || "").localeCompare(String(prev.date || "")) >= 0) {
      latestPara.set(p.petId, p);
    }
  }

  const alerts = new Map<string, PetPreventionAlert>();
  const evalDue = (dueDate: string) => {
    const dt = new Date(dueDate);
    if (isNaN(dt.getTime())) return null;
    dt.setHours(0, 0, 0, 0);
    if (dt > cutoff) return null;
    const diffDays = Math.round((now.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  latestVac.forEach((v, petId) => {
    const diffDays = evalDue(v.nextAppointmentDate);
    if (diffDays == null) return;
    const entry = alerts.get(petId) || {};
    entry.vaccine = {
      label: v.vaccineName || "วัคซีน",
      dueDate: v.nextAppointmentDate,
      diffDays,
    };
    alerts.set(petId, entry);
  });

  latestPara.forEach((p, petId) => {
    const diffDays = evalDue(p.nextAppointmentDate);
    if (diffDays == null) return;
    const entry = alerts.get(petId) || {};
    entry.parasite = {
      label: p.preventionName || "กำจัดปรสิต",
      dueDate: p.nextAppointmentDate,
      diffDays,
    };
    alerts.set(petId, entry);
  });

  return alerts;
}
