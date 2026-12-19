// Never store authenticated pages, API responses or student photos offline.
self.addEventListener("install", e => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET" ||
      new URL(request.url).origin !== self.location.origin) return;
  if (navigator.onLine !== false) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="mn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Aldar Boxing</title><style>body{margin:0;background:#101016;color:white;font:16px system-ui;display:grid;place-items:center;min-height:100vh;text-align:center}main{padding:24px}p{color:#cbcbd4}a{display:inline-block;color:white;background:#d31939;padding:12px 22px;border-radius:24px;text-decoration:none}</style><main><strong>ALDAR BOXING CLUB</strong><h2>Интернэт холболт тасарлаа</h2><p>Холболтоо шалгаад дахин оролдоно уу.</p><a href="">Дахин оролдох</a></main></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }, status: 503 }
  )));
});
self.addEventListener("push", event => {
  event.waitUntil(self.registration.showNotification("Шинэ зурвас", {
    body: "ALDAR BOXING CLUB · Чатаа нээнэ үү.",
    icon: "/aldar-192.png",
    tag: "aldar-chat",
    data: { url: "/?tab=chat" }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url || "/"));
});
