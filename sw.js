/*
 * Beecastle service worker: makes the app shell open offline.
 *
 * It caches only this site's own files (HTML, JS, CSS, icons). It never touches
 * requests to other origins, so nothing from Supabase (your data) is ever cached
 * here; offline data lives in the app's own encrypted-sync store.
 */
// Filled in at build time (vite.config.ts) with every built file: each build
// gets its own cache, and every screen (the note editor, the backup tools…)
// opens offline even if it was never opened online first.
const BUILD = '31360a27a6be';
const PRECACHE = ["./assets/Backups-2vyAk5yN.js","./assets/NoteEditor-0YsQjfSe.js","./assets/Private-Bl3D7_47.css","./assets/Private-DRuFFEoK.js","./assets/Wikireels-CEcwoxPV.css","./assets/Wikireels-sitNCjBq.js","./assets/cormorant-garamond-latin-500-normal-BsRWmXhO.woff2","./assets/cormorant-garamond-latin-500-normal-zIXX3Q-H.woff","./assets/cormorant-garamond-latin-600-normal-2CBVLo0M.woff","./assets/cormorant-garamond-latin-600-normal-Co1r35X9.woff2","./assets/eb-garamond-latin-400-italic-CDFyLPXJ.woff","./assets/eb-garamond-latin-400-italic-DSEbMgZu.woff2","./assets/eb-garamond-latin-400-normal-BCNrxLz_.woff2","./assets/eb-garamond-latin-400-normal-maQnHeKB.woff","./assets/eb-garamond-latin-500-normal-DZU8xF9o.woff","./assets/eb-garamond-latin-500-normal-DehAIUv0.woff2","./assets/eb-garamond-latin-600-normal-DHwxsLHv.woff2","./assets/eb-garamond-latin-600-normal-xCe6GkOx.woff","./assets/index-CqCQOiVx.js","./assets/index-Ctz4Kghx.css","./assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2","./assets/inter-cyrillic-wght-normal-DqGufNeO.woff2","./assets/inter-greek-ext-wght-normal-DlzME5K_.woff2","./assets/inter-greek-wght-normal-CkhJZR-_.woff2","./assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2","./assets/inter-latin-wght-normal-Dx4kXJAl.woff2","./assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2","./assets/rest-bell-BBydNSOU.mp3","./assets/rolldown-runtime-XKyaHtl9.js","./assets/signing-Brgl3VLe.js","./assets/src-CsNr4c6F.js"];
const CACHE = `beecastle-${BUILD}`;
// Every page the build writes (scripts/prerender.mjs), so any address opens offline.
// Kept under their file names, so a host that redirects /download never
// leaves a redirected response in the cache.
const PAGES = [
  '/',
  '/download.html',
  '/backups.html',
  '/wikireels.html',
  '/lotion.html',
  '/weak.html',
  '/badreads.html',
  '/404.html',
];
const SHELL = [
  ...PAGES,
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apps/lotion.svg',
  './icons/apps/weak.svg',
  './icons/apps/badreads.svg',
  './icons/apps/beecastle.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...SHELL, ...PRECACHE])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Older builds' caches go; the new one already holds everything.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Android releases and their latest.json change in place: always from the network.
  if (url.pathname.startsWith('/apps/')) return;

  if (request.mode === 'navigate') {
    // Pages: network first so updates arrive; offline, the cached copy of that
    // page, or else 404.html, which opens the app at any address.
    const path = url.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
    const page = path === '' || path === '/index' ? '/' : `${path}.html`;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !response.redirected && PAGES.includes(page)) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(page, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(page)) || caches.match('/404.html')),
    );
    return;
  }

  // Built assets have content hashes in their names, so cached copies never go stale.
  // Matched by address alone: a module import sends an Origin header the
  // precache request did not, and servers answer with Vary headers.
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
