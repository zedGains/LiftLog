// LiftLog service worker: makes the app installable and quick to open.
// Pages and scripts are network-first (so updates show up right away) with a cached fallback for bad gym signal.
// Database and sign-in requests always go straight to the network.
const CACHE = "liftlog-v102";
const EXC = "liftlog-ex-1"; // exercise photos: kept across app updates
const SHELL = ["./", "index.html", "config.js", "shim.js", "report.js", "vendor/supabase.js", "manifest.webmanifest", "icons/icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== EXC).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/ex/")) { // photos never change: cache first
    e.respondWith(caches.open(EXC).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((r) => r || caches.match("index.html"))));
});

// Reminders: the LiftLog reminder server sends a push; show it, and open the right screen when tapped.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "LiftLog", {
    body: d.body || "", tag: d.tag || "liftlog", renotify: true,
    icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: d.url || "/", editUrl: d.editUrl || "" },
    actions: d.editUrl ? [{ action: "edit", title: d.edit || "Edit reminder" }] : []
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const dd = e.notification.data || {};
  const url = new URL((e.action === "edit" && dd.editUrl) || dd.url || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    for (const w of ws) {
      if (new URL(w.url).origin !== self.location.origin || !("focus" in w)) continue;
      // navigate only works on a window this worker controls; otherwise open the link fresh
      return w.navigate(url).then((c) => (c || w).focus()).catch(() => self.clients.openWindow(url));
    }
    return self.clients.openWindow(url);
  }));
});
