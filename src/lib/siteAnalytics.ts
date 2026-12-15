import { auth, db } from "@/lib/firebase/config";
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";

export interface DailySiteAnalytics {
  date: string;
  totalViews: number;
  uniqueVisitors: number;
  clinicHomeViews: number;
  blogViews: number;
  lostFoundViews: number;
  portalViews: number;
  posterDownloads: number;
  updatedAt?: string;
}

export const SITE_ANALYTICS_QUERY_KEY = ["site-analytics"] as const;

const ADMIN_STAFF_ROLES = new Set([
  "superadmin",
  "owner",
  "admin",
  "doctor",
  "reception",
  "staff",
]);

/** Skip analytics for localhost dev and logged-in clinic/admin staff accounts. */
export function shouldSkipAnalytics(userRole?: string): boolean {
  if (typeof window === "undefined") return true;
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (userRole && ADMIN_STAFF_ROLES.has(userRole)) return true;

  const currentUser = auth.currentUser;
  if (currentUser) {
    if (currentUser.email === "jirawat.s@msu.ac.th") return true;
    try {
      if (window.localStorage.getItem("smilepet_staff_uid") === currentUser.uid) {
        return true;
      }
    } catch {
      // Ignore storage errors
    }
  }
  return false;
}

export function getThaiDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export type PublicPageSection =
  | "clinicHomeViews"
  | "blogViews"
  | "lostFoundViews"
  | "portalViews";

export function classifyPublicRoute(pathname: string): PublicPageSection | null {
  if (pathname === "/") return "clinicHomeViews";
  if (pathname === "/blog" || pathname.startsWith("/blog/")) return "blogViews";
  if (pathname === "/find" || pathname.startsWith("/find/")) return "lostFoundViews";
  if (pathname === "/portal" || pathname.startsWith("/portal/")) return "portalViews";
  return null;
}

export async function recordPublicPageView(
  pathname: string,
  userRole?: string
): Promise<void> {
  const section = classifyPublicRoute(pathname);
  if (!section || shouldSkipAnalytics(userRole)) return;

  const today = getThaiDateString();
  const sessionKey = `smilepet_pv_${today}_${pathname}`;
  try {
    if (window.sessionStorage.getItem(sessionKey)) {
      return;
    }
    window.sessionStorage.setItem(sessionKey, "1");
  } catch {
    // Ignore storage errors (private browsing, etc.)
  }

  let isUniqueToday = false;
  const uvKey = "smilepet_uv_date";
  try {
    if (window.localStorage.getItem(uvKey) !== today) {
      isUniqueToday = true;
      window.localStorage.setItem(uvKey, today);
    }
  } catch {
    // Ignore storage errors
  }

  try {
    await setDoc(
      doc(db, "site_analytics", today),
      {
        date: today,
        totalViews: increment(1),
        ...(isUniqueToday ? { uniqueVisitors: increment(1) } : {}),
        [section]: increment(1),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    // Do not disrupt user experience if analytics write fails
    console.warn("Site analytics write skipped:", err);
  }
}

export async function recordPosterDownload(userRole?: string): Promise<void> {
  if (shouldSkipAnalytics(userRole)) return;
  const today = getThaiDateString();
  try {
    await setDoc(
      doc(db, "site_analytics", today),
      {
        date: today,
        posterDownloads: increment(1),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("Poster analytics write skipped:", err);
  }
}

export async function fetchSiteAnalytics(days = 30): Promise<DailySiteAnalytics[]> {
  const snap = await getDocs(
    query(collection(db, "site_analytics"), orderBy("date", "desc"), limit(days))
  );
  return snap.docs.map((d) => {
    const data = d.data() as Partial<DailySiteAnalytics>;
    return {
      date: data.date || d.id,
      totalViews: data.totalViews || 0,
      uniqueVisitors: data.uniqueVisitors || 0,
      clinicHomeViews: data.clinicHomeViews || 0,
      blogViews: data.blogViews || 0,
      lostFoundViews: data.lostFoundViews || 0,
      portalViews: data.portalViews || 0,
      posterDownloads: data.posterDownloads || 0,
      updatedAt: data.updatedAt,
    };
  });
}
