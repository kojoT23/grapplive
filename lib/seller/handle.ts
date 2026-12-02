import { sampleSellerHandles } from "@/lib/mock-data/sellers";

// A seller's shop handle: the readable part of their shop link, grapplive.com/s/<handle>
// (ROADMAP.md §16 phase 6b). Unique, lowercase letters, numbers and hyphens. Reserved
// words are blocked. A handle that is changed keeps working as a redirect, and nobody
// else can take it, so an old link already shared on WhatsApp never breaks or gets hijacked.

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
// A seller may change their handle this many times in this window. It stops flipping
// a handle to dodge a bad name, and stops the redirect list growing without limit.
export const HANDLE_CHANGE_LIMIT = 3;
export const HANDLE_CHANGE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// Words that are routes or look official. (A handle also can't contain "grapplive"
// or "grappstore", so nobody can pose as the company.)
export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  "about", "account", "admin", "analytics", "api", "app", "auth", "cart", "categories", "category",
  "checkout", "contact", "customers", "dashboard", "deliver", "discover", "explore", "faq", "feed",
  "follow", "following", "help", "home", "legal", "live", "login", "logout", "notifications",
  "official", "ops", "orders", "payouts", "privacy", "product", "products", "profile", "public",
  "rider", "riders", "sales", "search", "sell", "seller", "sellers", "settings", "shop", "shops",
  "signup", "staff", "static", "store", "storefront", "support", "terms", "test", "null",
  "undefined", "verification", "verified", "wishlist", "www",
]);
const BRAND_WORDS = ["grapplive", "grappstore"];

export type HandleProblem = "too_short" | "too_long" | "characters" | "hyphen_edges" | "double_hyphen" | "reserved";

export const handleProblemText: Record<HandleProblem | "taken" | "unchanged" | "too_many_changes" | "forbidden", string> = {
  too_short: `Use at least ${HANDLE_MIN} characters.`,
  too_long: `Use ${HANDLE_MAX} characters or fewer.`,
  characters: "Use only lowercase letters, numbers and hyphens.",
  hyphen_edges: "Don't start or end with a hyphen.",
  double_hyphen: "Don't use two hyphens in a row.",
  reserved: "That name is reserved. Pick another.",
  taken: "That link is already taken.",
  unchanged: "That is already your link.",
  too_many_changes: `You can change your link ${HANDLE_CHANGE_LIMIT} times in 30 days. Try again later.`,
  forbidden: "Only the shop owner can change the link.",
};

// What a person typed, tidied: no spaces around it, lowercase, no leading "@".
export const normalizeHandle = (input: string): string => input.trim().replace(/^@+/, "").toLowerCase();

// Whether a handle is well formed and allowed (not whether somebody already has it).
export function handleProblem(handle: string): HandleProblem | null {
  if (handle.length < HANDLE_MIN) return "too_short";
  if (handle.length > HANDLE_MAX) return "too_long";
  if (!/^[a-z0-9-]+$/.test(handle)) return "characters";
  if (handle.startsWith("-") || handle.endsWith("-")) return "hyphen_edges";
  if (handle.includes("--")) return "double_hyphen";
  if (RESERVED_HANDLES.has(handle) || BRAND_WORDS.some((w) => handle.includes(w))) return "reserved";
  return null;
}

// A handle to offer a seller, from their shop name: "Ama's Fashion House" becomes
// "amas-fashion-house". The caller makes it unique with uniqueHandle.
export function suggestHandle(shopName: string): string {
  let slug = shopName
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-");
  // The company's own names aren't allowed in a handle, so a shop called "GRAPPlive
  // Fashion" is offered "fashion", not something that would be refused.
  for (const word of BRAND_WORDS) slug = slug.split(word).join("");
  let base = slug
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, HANDLE_MAX)
    .replace(/-+$/g, "");
  if (base.length < HANDLE_MIN) base = base ? `${base}-shop` : "my-shop";
  if (handleProblem(base)) base = `${base.slice(0, HANDLE_MAX - 5).replace(/-+$/g, "")}-shop`;
  return base;
}

// ---- who has which handle ----

// A seller, their handle now, and the ones they used to have.
export type HandleOwner = { sellerId: string; current?: string; previous: string[] };

export type HandleMatch = { sellerId: string; current?: string; isCurrent: boolean };

// Which seller a link belongs to. An old handle still finds its seller; `isCurrent`
// is false so the caller can send people on to the new one.
export function resolveHandle(handle: string, owners: HandleOwner[]): HandleMatch | null {
  const wanted = normalizeHandle(handle);
  for (const o of owners) if (o.current === wanted) return { sellerId: o.sellerId, current: o.current, isCurrent: true };
  for (const o of owners) if (o.previous.includes(wanted)) return { sellerId: o.sellerId, current: o.current, isCurrent: false };
  return null;
}

// Taken means somebody else has it now or had it before. (A seller's own old handles
// are theirs to take back.)
export function handleTaken(handle: string, owners: HandleOwner[], exceptSellerId?: string): boolean {
  return owners.some((o) => o.sellerId !== exceptSellerId && (o.current === handle || o.previous.includes(handle)));
}

// The first free handle starting from `base`: "ama", "ama-2", "ama-3" ...
export function uniqueHandle(base: string, owners: HandleOwner[], exceptSellerId?: string): string {
  if (!handleTaken(base, owners, exceptSellerId)) return base;
  for (let n = 2; n < 1000; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, HANDLE_MAX - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!handleTaken(candidate, owners, exceptSellerId)) return candidate;
  }
  return `${base.slice(0, HANDLE_MAX - 6)}-${Date.now() % 100000}`;
}

// Changes made inside the window, newest counted: for the change limit.
export function recentHandleChanges(history: { changedAt: number }[] | undefined, now: number): number {
  return (history ?? []).filter((h) => now - h.changedAt < HANDLE_CHANGE_WINDOW_MS).length;
}

// The sample seller a handle belongs to. It reads only fixtures, so a server page can
// use it to redirect straight away (which link previews rely on); handles chosen by
// sellers who signed up on a device are only known to that device.
export function sampleSellerIdForHandle(handle: string): string | undefined {
  const wanted = normalizeHandle(handle);
  return Object.entries(sampleSellerHandles).find(([, h]) => h === wanted)?.[0];
}
