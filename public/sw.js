self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// The handler is required for Android to offer installation.
// It does not cache anything, so the site keeps loading the latest version.
self.addEventListener("fetch", () => {});
