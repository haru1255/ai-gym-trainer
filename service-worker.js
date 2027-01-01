const CACHE_PREFIX = "formlab-shell-";
const CACHE_NAME = "formlab-shell-v1.0.0";
const APP_SHELL = [
  "./", "./index.html", "./offline.html", "./styles.css", "./app.js",
  "./movement.js", "./squat.js", "./squat-app.js", "./squat.html",
  "./exercise.js", "./form-analysis.js", "./exercise-app.js", "./exercise.html",
  "./workout.js", "./history.html", "./history-app.js", "./progress.html",
  "./progress-app.js", "./planner.js", "./planner.html", "./planner-app.js",
  "./training-intelligence.js", "./pwa.js", "./manifest.webmanifest",
  "./assets/favicon.svg", "./assets/icon-192.png", "./assets/icon-512.png"
];

function cacheKeyWithoutQuery(value) {
  const url = new URL(value, self.location.href);
  url.search = "";
  url.hash = "";
  return url.href;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(cacheKeyWithoutQuery(request.url), response.clone()).catch(() => {});
        }
        return response;
      } catch {
        const cachedPage = await cache.match(cacheKeyWithoutQuery(request.url));
        const offlinePage = await cache.match("./offline.html");
        return cachedPage || offlinePage || Response.error();
      }
    }

    const cachedAsset = await cache.match(request, { ignoreSearch: true });
    if (cachedAsset) return cachedAsset;

    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      return response;
    } catch {
      return Response.error();
    }
  })());
});
