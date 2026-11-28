/* KTmorgan service worker: precaches the whole static site so it opens offline. Generated at build time. */
const VERSION = "427342797d27";
const PRECACHE = ["./","./_next/static/chunks/255-38ca1830da7bf25e.js","./_next/static/chunks/284-39c3f3dc00cce11d.js","./_next/static/chunks/4bd1b696-c023c6e3521b1417.js","./_next/static/chunks/app/_not-found/page-73a7c0209efcaa68.js","./_next/static/chunks/app/atlas/page-bcf6ea172e03283c.js","./_next/static/chunks/app/layout-0501b69e05e927fb.js","./_next/static/chunks/app/page-84936c71fba6d3e6.js","./_next/static/chunks/c15bf2b0-23b96f27db3d4449.js","./_next/static/chunks/framework-acd67e14855de5a2.js","./_next/static/chunks/main-8c0b16a38db51a21.js","./_next/static/chunks/main-app-14408bc5a3c67587.js","./_next/static/chunks/pages/_app-7d307437aca18ad4.js","./_next/static/chunks/pages/_error-cb2a52f75f2162e2.js","./_next/static/chunks/polyfills-42372ed130431b0a.js","./_next/static/chunks/webpack-c45d3791f6740aa0.js","./_next/static/css/0449915de4a7934f.css","./_next/static/css/3ac3a3acd321a099.css","./_next/static/media/manrope-cyrillic-ext-wght-normal.d1990364.woff2","./_next/static/media/manrope-cyrillic-wght-normal.2ffcac4f.woff2","./_next/static/media/manrope-greek-wght-normal.6b69666c.woff2","./_next/static/media/manrope-latin-ext-wght-normal.f5cc7610.woff2","./_next/static/media/manrope-latin-wght-normal.fedf4c92.woff2","./_next/static/media/manrope-vietnamese-wght-normal.383b32a0.woff2","./_next/static/vgbHG6Yus9BiFsS8UnA5U/_buildManifest.js","./_next/static/vgbHG6Yus9BiFsS8UnA5U/_ssgManifest.js","./apple-touch-icon.png","./atlas/index.html","./atlas/index.txt","./bg.svg","./favicon.ico","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./icon.svg","./index.html","./index.txt","./manifest.webmanifest"];
const CACHE = "ktmorgan-" + VERSION;
const scoped = path => new URL(path, self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(scoped))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("ktmorgan-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    // Network first for pages (to pick up new versions), cached copy when offline.
    event.respondWith(fetch(req)
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match(scoped("./")))));
    return;
  }
  // Cache first for hashed static assets.
  event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
