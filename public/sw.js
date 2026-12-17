// Service Worker von Eistraining.
// Ziel: Der zuletzt gespeicherte Plan (Seite /offline, Daten im localStorage) ist an der Bande
// auch ohne Empfang lesbar. Alles andere bleibt "Netz zuerst", damit nie veraltete Daten erscheinen.

const VERSION = "v1";
const SHELL_CACHE = `eistraining-shell-${VERSION}`;
const STATIC_CACHE = `eistraining-static-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  await shell.addAll(PRECACHE);
  // Die JS- und CSS-Dateien der Offline-Seite gleich mitnehmen.
  const res = await shell.match(OFFLINE_URL);
  if (!res) return;
  const html = await res.text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
  const statics = await caches.open(STATIC_CACHE);
  await Promise.all(assets.map((url) => statics.add(url).catch(() => undefined)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("eistraining-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Unveränderliche Build-Dateien: Cache zuerst.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Seitenaufrufe: Netz zuerst. Ohne Netz die Offline-Seite mit dem letzten Plan zeigen.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (url.pathname === OFFLINE_URL && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(OFFLINE_URL, copy));
          }
          return res;
        })
        .catch(() => caches.match(OFFLINE_URL).then((hit) => hit || Response.error())),
    );
  }
});
