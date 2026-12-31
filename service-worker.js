const CACHE_NAME = "formlab-shell-v0.9.0";
const APP_SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./movement.js", "./squat.js", "./squat-app.js", "./squat.html", "./exercise.js", "./form-analysis.js", "./exercise-app.js", "./exercise.html", "./workout.js", "./history.html", "./history-app.js", "./progress.html", "./progress-app.js", "./planner.js", "./planner.html", "./planner-app.js", "./training-intelligence.js", "./manifest.webmanifest", "./assets/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html")))
  );
});
