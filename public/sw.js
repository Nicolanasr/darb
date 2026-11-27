const CACHE_NAME = "darb-offline-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = event.request.url;
  const isTileOrPhoto =
    url.includes("tile.openstreetmap.org") ||
    url.includes("opentopomap.org") ||
    url.includes("images.unsplash.com");

  if (!isTileOrPhoto) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const network = await fetch(event.request);
        if (network.ok) cache.put(event.request, network.clone());
        return network;
      } catch {
        return cached || Response.error();
      }
    })
  );
});
