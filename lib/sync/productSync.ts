// The seller's own online listings (ROADMAP.md phase 8-7). Till items are a
// different list and are never sent. Built-in samples belong to another seller id.
import { catalogProducts, type CatalogProduct } from "@/lib/mock-data/catalog";
import type { Outgoing } from "@/lib/sync/debtSync";

const KEY = "product:";
const samples = new Set(catalogProducts.map((p) => p.id)); // built-in demo listings are never sent

export function productChanges(products: CatalogProduct[], sellerId: string, sent: Record<string, string>): Outgoing[] {
  const url = "/api/shop/products";
  const mine = products.filter((p) => p.sellerId === sellerId && !samples.has(p.id));
  const here = new Set(mine.map((p) => KEY + p.id));
  return [
    ...mine.map((p) => ({ key: KEY + p.id, url, body: JSON.stringify(p) })),
    // Only what this phone sent before can be removed by it.
    ...Object.keys(sent)
      .filter((k) => k.startsWith(KEY) && !here.has(k))
      .map((k) => ({ key: k, url, body: JSON.stringify({ id: k.slice(KEY.length), removed: true }) })),
  ].filter((x) => sent[x.key] !== x.body);
}
