// Network first. Only public, same-origin static resources qualify for offline use.
const cacheName = "marshymellow-public-20261215-v3";
const base = new URL(self.registration.scope);
const shell = ["index.html","security.js","site-state.js?v=20260905-1","theme.js?v=20261215-1",
  "theme.css?v=20261215-1","marshy-delights.css?v=20261215-2","marshy-delights.js?v=20261215-1",
  "assets/supabase-2.110.7.min.js","memories.js?v=20261215-2","home.js?v=20261215-1","passport.js?v=20261215-1",
  "assets/web/marshy-logo.webp","assets/web/pet-idle.webp","assets/web/star-small.webp","assets/web/marshy-star-portrait.webp"];
const publicPages = new Set(["index.html","games.html","headset.html","projects.html","scrapbook.html"]);
self.addEventListener("install", event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(shell))
));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith("marshymellow-public-") && name !== cacheName) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const file = url.pathname.slice(base.pathname.length) || "index.html";
  const page = publicPages.has(file);
  if (!page && !/^(?:assets\/(?:web|fonts|space-bullet-hell)\/|assets\/supabase-2\.110\.7\.min\.js$|(?:theme|security|site-state|home|memories|passport|worlds|marshy-delights|games|game-refresh|headset-refresh|dungeon-game|snake-game)\.(?:js|css)$)/.test(file)) return;
  // Never store query parameters from shared links, OAuth redirects or draft data.
  const key = new URL(file,base);
  if (!page && /^\?v=[\d-]+$/.test(url.search)) key.search = url.search;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && !response.redirected && response.status === 200 && (!url.search || key.search || (page && /^\?snacks=[\w,%+-]+$/.test(url.search)))) {
        const copy = response.clone();
        try { await (await caches.open(cacheName)).put(key,copy); } catch { /* Storage may be disabled. */ }
      }
      return response;
    } catch {
      const cached = await caches.match(key,{cacheName});
      if (cached) return cached;
      if (page) return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>MarshyMellow offline</title><main><h1>You’re offline</h1><p>Reconnect to visit this page for the first time.</p><a href="index.html">Back to Marshy</a></main>',{headers:{"Content-Type":"text/html;charset=utf-8"}});
      return Response.error();
    }
  })());
});
