// One account, two sales books (ROADMAP.md §16 phase 7-B39): the walk-in shop's and the
// online seller's. The book is chosen by what the seller is set to now. The online book
// keeps the account's own id, so app orders and products still match it.
import { BACKUP_LISTS } from "./backup";

const SHOP = ":shop";

export const bookIdFor = (accountId: string, sellerType?: string) => (sellerType === "walk_in_shop" ? `${accountId}${SHOP}` : accountId);
export const accountOf = (bookId: string) => (bookId.endsWith(SHOP) ? bookId.slice(0, -SHOP.length) : bookId);

// Records saved before the split: those of accounts now set to "shop" move to the shop book.
export function moveToShopBooks(saved: Record<string, unknown>, shopAccounts: string[]): Record<string, unknown> {
  const move = (id: string) => (shopAccounts.includes(id) ? `${id}${SHOP}` : id);
  const next: Record<string, unknown> = { ...saved };
  for (const key of BACKUP_LISTS) {
    const list = saved[key] as { sellerId: string }[] | undefined;
    if (list) next[key] = list.map((x) => ({ ...x, sellerId: move(x.sellerId) }));
  }
  for (const key of ["creditBySeller", "offerBySeller", "lastBackupBySeller"]) {
    const map = saved[key] as Record<string, unknown> | undefined;
    if (map) next[key] = Object.fromEntries(Object.entries(map).map(([id, value]) => [move(id), value]));
  }
  return next;
}
