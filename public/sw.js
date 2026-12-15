// PWA + Web Push Service Worker for SmilePet Find
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Pass-through network requests to keep SSR and Firestore data fresh
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: "SmilePet Find", body: event.data.text() } };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || "SmilePet Find — แจ้งเตือนสัตว์หาย";
  const body = notification.body || data.body || "มีประกาศใหม่ในพื้นที่ที่คุณติดตาม";
  const targetUrl = data.url || "/find";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: notification.icon || "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "smilepet-find-alert",
      renotify: true,
      data: { url: targetUrl },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/find";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl).catch(() => null);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
