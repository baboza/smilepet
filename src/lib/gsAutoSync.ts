import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export interface GsAutoCourseConfig {
  active: boolean;
  startDate: string; // YYYY-MM-DD
  totalDays: number; // default 84
  defaultDoseMl?: string;
  defaultWeight?: string;
}

const GS_SITES = ["สะบักซ้าย", "สะบักขวา", "สีข้างซ้าย", "สีข้างขวา"];

const getTodayLocalStr = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split("T")[0];
};

/**
 * Automatically backfills missing daily GS injection records from `gsAutoCourse.startDate`
 * up to today (capped at `totalDays`, e.g. 84) whenever the pet profile is opened.
 * Marks the course inactive automatically once all `totalDays` are completed.
 */
export async function syncPetGsAutoCourse(
  petId: string,
  petData: any,
  existingGsDocs: Array<{ id: string; data: any }>
): Promise<Array<{ id: string; data: any }>> {
  const cfg: GsAutoCourseConfig | undefined = petData?.gsAutoCourse;
  if (!cfg || !cfg.active || !cfg.startDate) {
    return existingGsDocs;
  }

  // Never auto-insert for deceased pets
  if (petData?.status === "เสียชีวิตแล้ว") {
    return existingGsDocs;
  }

  const totalDays = Number(cfg.totalDays) || 84;
  const start = new Date(`${cfg.startDate}T00:00:00Z`);
  const today = new Date(`${getTodayLocalStr()}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(today.getTime()) || today < start) {
    return existingGsDocs;
  }

  const existingDates = new Set(existingGsDocs.map((d) => d.data?.date).filter(Boolean));
  const batch = writeBatch(db);
  const newlyAdded: Array<{ id: string; data: any }> = [];

  let dayNum = 1;
  let reachedCourseEnd = false;

  for (
    let dt = new Date(start);
    dt <= today && dayNum <= totalDays;
    dt.setUTCDate(dt.getUTCDate() + 1)
  ) {
    const dateStr = dt.toISOString().split("T")[0];
    if (!existingDates.has(dateStr)) {
      const ref = doc(collection(db, "gs_records"));
      const payload = {
        petId,
        date: dateStr,
        dayNumber: dayNum,
        weight: cfg.defaultWeight || "",
        doseMl: cfg.defaultDoseMl || "",
        site: GS_SITES[(dayNum - 1) % GS_SITES.length],
        notes: "บันทึกอัตโนมัติตามคอร์สรายวัน",
        autoDaily: true,
        createdAt: `${dateStr}T10:00:00.000Z`,
      };
      batch.set(ref, payload);
      newlyAdded.push({ id: ref.id, data: payload });
    }
    if (dayNum === totalDays) {
      reachedCourseEnd = true;
    }
    dayNum++;
  }

  if (newlyAdded.length > 0) {
    await batch.commit();
  }

  if (reachedCourseEnd && existingGsDocs.length + newlyAdded.length >= totalDays) {
    await updateDoc(doc(db, "pets", petId), {
      "gsAutoCourse.active": false,
    }).catch(() => {});
  }

  return [...existingGsDocs, ...newlyAdded];
}

/**
 * Helper to fetch & sync GS records for a single pet (if needed independently).
 */
export async function fetchAndSyncPetGsRecords(petId: string, petData: any) {
  const snap = await getDocs(query(collection(db, "gs_records"), where("petId", "==", petId)));
  const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  return syncPetGsAutoCourse(petId, petData, docs);
}
