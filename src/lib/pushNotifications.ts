import { getToken, onMessage, deleteToken } from "firebase/messaging";
import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { db, getMessagingInstance } from "@/lib/firebase/config";

const LS_TOKEN_KEY = "smilepet_push_token";
const LS_PROVINCE_KEY = "smilepet_push_province";

function tokenToDocId(token: string): string {
  // Use a deterministic URL-safe hash/prefix so Firestore doc IDs never exceed limits or contain "/"
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) | 0;
  }
  return `fcm_${Math.abs(hash).toString(36)}_${token.slice(-12).replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

export function getSavedPushSubscription(): { token: string | null; province: string | null } {
  if (typeof window === "undefined") return { token: null, province: null };
  try {
    return {
      token: window.localStorage.getItem(LS_TOKEN_KEY),
      province: window.localStorage.getItem(LS_PROVINCE_KEY),
    };
  } catch {
    return { token: null, province: null };
  }
}

export async function subscribeToLostFoundPush(options: {
  province: string;
  uid?: string | null;
}): Promise<{ ok: boolean; error?: string; token?: string }> {
  if (typeof window === "undefined") {
    return { ok: false, error: "เบราว์เซอร์ไม่รองรับการแจ้งเตือน" };
  }

  const vapidKey =
    process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ||
    "BLmFAxAclT-K7d8MipBI19xzi32Cxr2HQqgJUd_CkYjUyU9z0N1L-_a5dqLMnLS69PM9EhF_BYDQ06hKRNOaxgA";

  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return {
      ok: false,
      error: "อุปกรณ์นี้ไม่รองรับการแจ้งเตือน (บน iPhone/iPad ต้องติดตั้งแอปลงหน้าจอโฮมก่อน)",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      error: "กรุณากด 'อนุญาต' (Allow) การแจ้งเตือนในเบราว์เซอร์ก่อนครับ",
    };
  }

  const messaging = await getMessagingInstance();
  if (!messaging) {
    return {
      ok: false,
      error: "เบราว์เซอร์นี้ยังไม่รองรับ Firebase Web Push",
    };
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, error: "ไม่สามารถสร้างรหัสแจ้งเตือนจากอุปกรณ์นี้ได้" };
    }

    const docId = tokenToDocId(token);
    await setDoc(
      doc(db, "push_subscriptions", docId),
      {
        token,
        province: options.province || "ทั้งหมด",
        uid: options.uid || "",
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    try {
      window.localStorage.setItem(LS_TOKEN_KEY, token);
      window.localStorage.setItem(LS_PROVINCE_KEY, options.province || "ทั้งหมด");
    } catch {
      // Ignore storage errors
    }

    return { ok: true, token };
  } catch (err: any) {
    console.error("Push subscription error:", err);
    const code = err?.code || "";
    if (code === "permission-denied") {
      return {
        ok: false,
        error: "ยังไม่ได้เปิดสิทธิ์ Firestore Rules สำหรับ push_subscriptions",
      };
    }
    return {
      ok: false,
      error: `เกิดข้อผิดพลาดในการเปิดแจ้งเตือน (${code || err?.message || "unknown"})`,
    };
  }
}

export async function unsubscribeFromLostFoundPush(): Promise<void> {
  if (typeof window === "undefined") return;
  const { token } = getSavedPushSubscription();
  try {
    const messaging = await getMessagingInstance();
    if (messaging) {
      await deleteToken(messaging).catch(() => null);
    }
    if (token) {
      await deleteDoc(doc(db, "push_subscriptions", tokenToDocId(token))).catch(() => null);
    }
    window.localStorage.removeItem(LS_TOKEN_KEY);
    window.localStorage.removeItem(LS_PROVINCE_KEY);
  } catch {
    // Ignore cleanup errors
  }
}

export async function listenForegroundPush(
  onPayload: (payload: { title: string; body: string; url: string }) => void
): Promise<() => void> {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};

  const unsubscribe = onMessage(messaging, (payload) => {
    const title = payload.notification?.title || payload.data?.title || "SmilePet Find";
    const body = payload.notification?.body || payload.data?.body || "มีประกาศใหม่";
    const url = payload.data?.url || "/find";
    onPayload({ title, body, url });
  });

  return unsubscribe;
}
