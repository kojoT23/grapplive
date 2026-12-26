// The shop's records as one file, until a backend keeps them (7-B36). PINs and
// voice notes are not in it: a short PIN's hash is easy to guess, and notes are large.

export const BACKUP_LISTS = ["entries", "days", "quickItems", "customers", "cashNotes", "nearbyOrders", "handovers", "requests", "losses"] as const;
type ListKey = (typeof BACKUP_LISTS)[number];
type Row = { id: string; sellerId: string };

type Source = Record<ListKey, Row[]> & { creditBySeller: Record<string, boolean> };

export function buildBackup(state: Source, sellerId: string, shop: string, now: number): string {
  return JSON.stringify({
    app: "grapplive-shop",
    version: 1,
    shop,
    savedAt: now,
    creditOn: state.creditBySeller[sellerId],
    lists: Object.fromEntries(BACKUP_LISTS.map((k) => [k, state[k].filter((x) => x.sellerId === sellerId)])),
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export type Backup = { shop: string; savedAt: number; creditOn?: boolean; lists: Record<ListKey, Row[]> };

// Anything that doesn't look like our own file is refused whole, so a half-read one can't break the till.
export function parseBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text);
    if (b?.app !== "grapplive-shop" || b.version !== 1 || !isObject(b.lists)) return null;
    const lists = b.lists as Record<string, unknown>;
    const sound = BACKUP_LISTS.every((k) => Array.isArray(lists[k]) && (lists[k] as unknown[]).every((x) => isObject(x) && typeof x.id === "string"));
    const sales = sound && (lists.entries as Record<string, unknown>[]).every((e) => Array.isArray(e.lines) && typeof e.totalGHS === "number" && isObject(e.by));
    if (!sales) return null;
    return { shop: String(b.shop), savedAt: Number(b.savedAt), creditOn: typeof b.creditOn === "boolean" ? b.creditOn : undefined, lists: b.lists };
  } catch {
    return null;
  }
}
