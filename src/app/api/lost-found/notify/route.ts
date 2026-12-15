import { NextResponse } from "next/server";
import { collection, deleteDoc, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { getAdminFirestore, getAdminMessaging } from "@/lib/firebase/admin";

interface NotifyRequestBody {
  event: "new_post" | "new_sighting" | "test";
  postId?: string;
  token?: string;
  sightingLocation?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<NotifyRequestBody>;
    const event = body.event;
    const postId = typeof body.postId === "string" ? body.postId.trim() : "";

    if (event !== "new_post" && event !== "new_sighting" && event !== "test") {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }

    const adminMessaging = getAdminMessaging();
    if (!adminMessaging) {
      return NextResponse.json({
        sent: 0,
        skippedReason: "Firebase Admin credentials not configured",
      });
    }

    if (event === "test") {
      const targetToken = typeof body.token === "string" ? body.token.trim() : "";
      if (!targetToken) {
        return NextResponse.json({ error: "Missing token" }, { status: 400 });
      }
      await adminMessaging.send({
        token: targetToken,
        notification: {
          title: "🔔 ทดสอบแจ้งเตือน SmilePet Find",
          body: "อุปกรณ์นี้พร้อมรับแจ้งเตือนสัตว์หายและเบาะแสใหม่แล้วครับ!",
        },
        data: {
          title: "🔔 ทดสอบแจ้งเตือน SmilePet Find",
          body: "อุปกรณ์นี้พร้อมรับแจ้งเตือนสัตว์หายและเบาะแสใหม่แล้วครับ!",
          url: "/find",
          tag: "smilepet-test-alert",
        },
        webpush: {
          fcmOptions: { link: "https://smilepet.site/find" },
          notification: {
            icon: "https://smilepet.site/icons/icon-192.png",
            badge: "https://smilepet.site/icons/icon-192.png",
          },
        },
      });
      return NextResponse.json({ sent: 1 });
    }

    if (!postId) {
      return NextResponse.json({ error: "Missing postId" }, { status: 400 });
    }

    // Verify post exists in Firestore to prevent arbitrary push spam
    const adminDb = getAdminFirestore();
    let postData: Record<string, any> | null = null;
    if (adminDb) {
      const snap = await adminDb.collection("lost_found_posts").doc(postId).get();
      if (snap.exists) postData = snap.data() || null;
    } else {
      const snap = await getDoc(doc(db, "lost_found_posts", postId));
      if (snap.exists()) postData = snap.data() || null;
    }

    if (!postData) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const province = String(postData.province || "มหาสารคาม");
    const species = String(postData.species || "สัตว์เลี้ยง");
    const petName = String(postData.petName || "").trim();
    const location = String(postData.location || "").trim();
    const postType = postData.type === "found" ? "found" : "lost";
    const authorUid = String(postData.authorUid || "").trim();

    // Collect target FCM tokens
    const tokenDocs: { id: string; token: string; uid?: string }[] = [];

    if (event === "new_sighting") {
      if (!authorUid) {
        return NextResponse.json({ sent: 0, skippedReason: "No authorUid on post" });
      }
      if (adminDb) {
        const snap = await adminDb
          .collection("push_subscriptions")
          .where("uid", "==", authorUid)
          .get();
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.token) tokenDocs.push({ id: d.id, token: data.token, uid: data.uid });
        });
      } else {
        const snap = await getDocs(
          query(collection(db, "push_subscriptions"), where("uid", "==", authorUid))
        );
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.token) tokenDocs.push({ id: d.id, token: data.token, uid: data.uid });
        });
      }
    } else {
      const targetProvinces = province && province !== "ทั้งหมด" ? [province, "ทั้งหมด"] : ["ทั้งหมด"];
      if (adminDb) {
        const snap = await adminDb
          .collection("push_subscriptions")
          .where("province", "in", targetProvinces)
          .get();
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.token) {
            tokenDocs.push({ id: d.id, token: data.token, uid: data.uid });
          }
        });
      } else {
        const snap = await getDocs(
          query(collection(db, "push_subscriptions"), where("province", "in", targetProvinces))
        );
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.token) {
            tokenDocs.push({ id: d.id, token: data.token, uid: data.uid });
          }
        });
      }
    }

    // Deduplicate tokens
    const uniqueMap = new Map<string, string>();
    for (const item of tokenDocs) {
      if (!uniqueMap.has(item.token)) uniqueMap.set(item.token, item.id);
    }
    const tokens = Array.from(uniqueMap.keys());
    if (tokens.length === 0) {
      return NextResponse.json({ sent: 0, skippedReason: "No subscribers" });
    }

    const shortSpecies = species === "สุนัข" ? "หมา" : species;
    const title =
      event === "new_sighting"
        ? `📍 มีเบาะแสใหม่ของ ${petName || shortSpecies}!`
        : postType === "lost"
          ? `🚨 ${shortSpecies}หาย จ.${province}${petName ? ` (${petName})` : ""}`
          : `🐾 ตามหาเจ้าของ (${shortSpecies}) จ.${province}`;

    const bodyText =
      event === "new_sighting"
        ? `พบเบาะแสล่าสุด${body.sightingLocation ? ` แถว ${body.sightingLocation}` : ""} กดดูพิกัดบนแผนที่`
        : `${location ? `พิกัด: ${location} • ` : ""}ช่วยกันสอดส่องหรือกดดูรายละเอียดบน SmilePet Find`;

    const targetUrl = `/find/${postId}`;

    let totalSent = 0;
    const deadDocIds: string[] = [];

    // FCM multicast limit is 500 tokens per batch
    for (let i = 0; i < tokens.length; i += 500) {
      const batch = tokens.slice(i, i + 500);
      const res = await adminMessaging.sendEachForMulticast({
        tokens: batch,
        notification: {
          title,
          body: bodyText,
        },
        data: {
          title,
          body: bodyText,
          url: targetUrl,
          tag: `smilepet-${event}-${postId}`,
        },
        webpush: {
          fcmOptions: {
            link: `https://smilepet.site${targetUrl}`,
          },
          notification: {
            icon: "https://smilepet.site/icons/icon-192.png",
            badge: "https://smilepet.site/icons/icon-192.png",
          },
        },
      });

      totalSent += res.successCount;
      res.responses.forEach((r, idx) => {
        const code = r.error?.code;
        if (
          code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token"
        ) {
          const deadId = uniqueMap.get(batch[idx]);
          if (deadId) deadDocIds.push(deadId);
        }
      });
    }

    // Prune dead tokens
    if (deadDocIds.length > 0) {
      await Promise.all(
        deadDocIds.map((id) =>
          adminDb
            ? adminDb.collection("push_subscriptions").doc(id).delete().catch(() => null)
            : deleteDoc(doc(db, "push_subscriptions", id)).catch(() => null)
        )
      );
    }

    return NextResponse.json({ sent: totalSent, totalSubscribers: tokens.length });
  } catch (err: any) {
    console.error("Push notify error:", err);
    return NextResponse.json(
      { sent: 0, error: "Notify failed", detail: err?.message || String(err) },
      { status: 500 }
    );
  }
}
