// Lets the walk-in shop's till open with no data (ROADMAP.md §16 phase 7-B32a).
// It keeps the shop's screens and the app's own files. It holds no sales: those
// are saved by the app itself. Buyers never get it (only the till registers it).
const CACHE = "grapplive-till-v1";
const SHOP_PAGES = [
  "/dashboard", "/back-office", "/sales", "/sales/sell", "/sales/items", "/sales/ready",
  "/sales/receipts", "/sales/customers", "/sales/money-out", "/sales/nearby",
  "/sales/close", "/sales/report", "/sales/days", "/sales/team", "/notifications", "/sales/backup", "/sales/banner", "/settings", "/settings/business",
];
// A screen opened once with data can also be opened again without it.
const VISITED = /^\/sales\/(days|replace)\/[^/]+$/;
const WAIT_MS = 3000; // a weak signal must not leave the till hanging

const assetsIn = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || [])];

// The app's files first, the screen last: a screen is only kept once everything it needs is.
async function keep(path, response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  await Promise.all(
    assetsIn(html).map(async (url) => {
      if (await cache.match(url)) return;
      const res = await fetch(url);
      if (!res.ok) throw new Error("missing " + url);
      await cache.put(url, res);
    })
  );
  await cache.put(path, response);
}

// Fetches every shop screen again, then drops files that no kept screen uses.
async function refresh() {
  const results = await Promise.allSettled(
    SHOP_PAGES.map(async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok || res.redirected) throw new Error("not kept " + path);
      await keep(path, res);
    })
  );
  if (results.some((r) => r.status === "rejected")) return false;
  const cache = await caches.open(CACHE);
  const theme = await fetch("/theme.js").catch(() => null);
  if (theme && theme.ok) await cache.put("/theme.js", theme);
  const keys = await cache.keys();
  const used = new Set();
  for (const key of keys) {
    if (new URL(key.url).pathname.startsWith("/_next/")) continue;
    for (const url of assetsIn(await (await cache.match(key)).text())) used.add(url);
  }
  await Promise.all(
    keys.map((key) => {
      const { pathname, search } = new URL(key.url);
      return pathname.startsWith("/_next/") && !used.has(pathname + search) ? cache.delete(key) : null;
    })
  );
  return true;
}

const noData = () =>
  new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>No data</title><body style="font-family:sans-serif;padding:24px"><h1 style="font-size:18px">No data</h1>' +
      '<p>This screen needs data. Your shop still works.</p><p><a href="/dashboard">Open my shop</a></p>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );

// The installed app starts at /home (older installs too), and "/" is the bare address. With
// no data, or no answer in time, both open the shop, but only on a phone that keeps it.
const LAUNCH = ["/", "/home"];

async function launch(network) {
  const kept = await (await caches.open(CACHE)).match("/dashboard");
  if (!kept) return network.catch(noData);
  const toShop = () => Response.redirect(self.location.origin + "/dashboard");
  const slow = new Promise((resolve) => setTimeout(() => resolve(toShop()), WAIT_MS));
  return Promise.race([network.then((res) => (res.status >= 500 ? toShop() : res)), slow]).catch(toShop);
}

async function screen(event, path) {
  const shop = SHOP_PAGES.includes(path) || VISITED.test(path);
  const cached = shop ? await (await caches.open(CACHE)).match(path) : undefined;
  const network = fetch(event.request).then((res) => {
    if (shop && res.ok && !res.redirected) event.waitUntil(keep(path, res.clone()).catch(() => {}));
    return res;
  });
  if (LAUNCH.includes(path)) return launch(network);
  if (!cached) return network.catch(noData);
  const slow = new Promise((resolve) => setTimeout(() => resolve(cached), WAIT_MS));
  return Promise.race([network.then((res) => (res.ok ? res : cached)), slow]).catch(() => cached);
}

async function asset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("message", (event) => {
  if (event.data !== "refresh") return;
  event.waitUntil(
    refresh()
      .catch(() => false)
      .then((ready) => event.source && event.source.postMessage({ type: "till-ready", ready }))
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) return event.respondWith(asset(request));
  if (url.pathname === "/theme.js") {
    return event.respondWith(fetch(request).catch(async () => (await (await caches.open(CACHE)).match("/theme.js")) || Response.error()));
  }
  if (request.mode === "navigate") return event.respondWith(screen(event, url.pathname));
});
