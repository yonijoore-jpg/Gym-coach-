const root = self.registration.scope;
const cacheName = "gym-coach-shell-v10";
const assets = [
  "./",
  "index.html",
  "app.js?v=4",
  "coach.js",
  "coach.css",
  "cloud.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          assets.map(
            (path) => new Request(new URL(path, root), { cache: "reload" }),
          ),
        ),
      ).then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("gym-coach-shell-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(root))
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (
        (await cache.match(
          event.request.mode === "navigate"
            ? new URL("index.html", root).href
            : event.request,
        )) || fetch(event.request)
      );
    })(),
  );
});
self.addEventListener("push", (event) => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || "Gym Coach", {
      body: data.body,
      tag: data.key,
      icon: new URL("icon-192.png", root).href,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = new URL(
        event.notification.tag?.startsWith("recovery")
          ? "./#Home"
          : "./#Agenda",
        root,
      );
      for (const client of await self.clients.matchAll({ type: "window" })) {
        if (client.url.startsWith(root)) {
          await client.focus();
          client.postMessage({ page: url.hash.slice(1) });
          return;
        }
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
