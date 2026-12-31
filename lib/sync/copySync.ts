// The whole backup file, sent once a day (ROADMAP.md phase 8-6). Nothing is sent
// until this phone is "linked": otherwise a new phone could bury the good copy.
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useSaleSyncStore } from "@/lib/sync/saleSync";
import { BACKUP_LISTS, buildBackup } from "@/lib/sales/backup";

const DAY = 86_400_000;

export async function sendCopy(shop: string, force = false): Promise<boolean> {
  const { token, bookId, linked, copiedAt } = useSaleSyncStore.getState();
  if (!token || !bookId || !linked || (!force && copiedAt && Date.now() - copiedAt < DAY)) return false;
  const state = useSalesBookStore.getState();
  // The full copy holds one book: the till's if it has records, else the online one.
  const account = bookId.replace(/:shop$/, "");
  const has = (id: string) => BACKUP_LISTS.some((k) => state[k].some((x) => x.sellerId === id));
  const book = [`${account}:shop`, account, bookId].find(has);
  if (!book) return false;
  try {
    const res = await fetch("/api/shop/backup", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: buildBackup(state, book, shop, Date.now()),
    });
    if (res.ok) useSaleSyncStore.setState({ copiedAt: Date.now() });
    return res.ok;
  } catch {
    return false;
  }
}

// null: the server has no copy. undefined: could not ask.
export async function fetchCopy(): Promise<string | null | undefined> {
  try {
    const res = await fetch("/api/shop/backup", { headers: { authorization: `Bearer ${useSaleSyncStore.getState().token}` }, cache: "no-store" });
    if (res.status === 204) return null;
    return res.ok ? await res.text() : undefined;
  } catch {
    return undefined;
  }
}
