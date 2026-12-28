import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// public/sw.js is run here against a fake cache and network (7-B32a).
const code = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");
const ORIGIN = "https://shop.test";
const page = (asset: string) => `<script src="/_next/static/chunks/${asset}.js"></script>`;

function load(network: (path: string) => Response | Promise<Response>) {
  const store = new Map<string, Response>();
  const key = (r: string | { url: string }) => new URL(typeof r === "string" ? r : r.url, ORIGIN).pathname;
  const cache = {
    match: async (r: string) => store.get(key(r))?.clone(),
    put: async (r: string, res: Response) => void store.set(key(r), res),
    keys: async () => [...store.keys()].map((p) => ({ url: ORIGIN + p })),
    delete: async (r: { url: string }) => store.delete(key(r)),
  };
  const net = vi.fn(async (r: string | { url: string }) => network(key(r)));
  const self = { location: { origin: ORIGIN }, addEventListener: () => {} };
  const api = new Function("self", "caches", "fetch", `${code}; return { refresh, screen, asset, SHOP_PAGES };`)(
    self,
    { open: async () => cache },
    net
  );
  const open = (path: string) => api.screen({ request: { url: ORIGIN + path }, waitUntil: () => {} }, path) as Promise<Response>;
  return { ...api, open, store, net };
}

const site = (version: string) => (path: string) => new Response(path.startsWith("/_next/") ? "js" : page(version));
const down = () => Promise.reject(new TypeError("offline"));

describe("offline till", () => {
  it("lists every shop screen, so a new one is not forgotten", () => {
    const root = join(process.cwd(), "app/(seller)/sales");
    const found = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("page.tsx") && !f.includes("["))
      .map((f) => `/sales/${f.replace(/\/?page\.tsx$/, "")}`.replace(/\/$/, ""));
    const { SHOP_PAGES } = load(down);
    expect(SHOP_PAGES).toEqual(expect.arrayContaining([...found, "/dashboard", "/back-office"]));
  });

  it("opens the till and its files with no data after one visit with data", async () => {
    let online = true;
    const sw = load((p) => (online ? site("v1")(p) : down()));
    expect(await sw.refresh()).toBe(true);
    online = false;
    expect(await (await sw.open("/sales/sell")).text()).toBe(page("v1"));
    expect(await (await sw.asset({ url: `${ORIGIN}/_next/static/chunks/v1.js` })).text()).toBe("js");
  });

  it("shows the kept screen when the signal is too weak to answer", async () => {
    vi.useFakeTimers();
    let slow = false;
    const sw = load((p) => (slow ? new Promise<Response>(() => {}) : site("v1")(p)));
    await sw.refresh();
    slow = true;
    const opening = sw.open("/sales/sell");
    await vi.advanceTimersByTimeAsync(3000);
    expect(await (await opening).text()).toBe(page("v1"));
    vi.useRealTimers();
  });

  it("is not ready, and keeps no screen, when a file cannot be fetched", async () => {
    const sw = load((p) => (p.startsWith("/_next/") ? new Response("", { status: 404 }) : new Response(page("v1"))));
    expect(await sw.refresh()).toBe(false);
    expect(sw.store.has("/sales/sell")).toBe(false);
  });

  it("drops old files after an update", async () => {
    let version = "v1";
    const sw = load((p) => site(version)(p));
    await sw.refresh();
    version = "v2";
    await sw.refresh();
    expect(sw.store.has("/_next/static/chunks/v2.js")).toBe(true);
    expect(sw.store.has("/_next/static/chunks/v1.js")).toBe(false);
  });

  it("says there is no data for a screen it does not keep", async () => {
    const sw = load(down);
    expect(await (await sw.open("/search")).text()).toContain("No data");
    expect(await (await sw.open("/home")).text()).toContain("No data"); // no shop on this phone
  });

  it("opens the shop from the installed app's start screen with no data", async () => {
    let online = true;
    const sw = load((p) => (online ? site("v1")(p) : down()));
    await sw.refresh();
    online = false;
    for (const path of ["/home", "/"]) {
      const res = await sw.open(path);
      expect(res.status).toBe(302);
      expect(res.headers.get("location")).toBe(`${ORIGIN}/dashboard`);
    }
  });

  it("opens the shop when the start screen gets no answer in 3 seconds, and Home when it does", async () => {
    vi.useFakeTimers();
    let slow = false;
    const sw = load((p) => (slow ? new Promise<Response>(() => {}) : site("v1")(p)));
    await sw.refresh();
    expect((await sw.open("/home")).status).toBe(200);
    slow = true;
    const opening = sw.open("/home");
    await vi.advanceTimersByTimeAsync(3000);
    expect((await opening).headers.get("location")).toBe(`${ORIGIN}/dashboard`);
    vi.useRealTimers();
  });
});
