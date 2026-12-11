// Pass-through service worker: makes the game installable, caches nothing,
// so testers always get the newest build.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
