// Listings from other phones (ROADMAP.md phase 8-8). Their ids start "srv-".
// They can be seen but not ordered until orders reach the server.
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

export const isRemoteId = (id: string) => id.startsWith("srv-");

export type Listing = { shopId: string; id: string; name: string; pricePesewas: number; stock: number; details: Partial<CatalogProduct> };

export function mergeListings(local: CatalogProduct[], listings: Listing[]): CatalogProduct[] {
  const own = local.filter((p) => !isRemoteId(p.id));
  // This phone's own listings come back from the server: don't show them twice.
  const mine = new Set(own.map((p) => `${p.id}|${p.name}|${p.sellerName}`));
  const remote = listings
    .filter((l) => !mine.has(`${l.id}|${l.name}|${l.details.sellerName}`))
    .map((l) => ({
      ...(l.details as CatalogProduct),
      id: `srv-${l.shopId}-${l.id}`,
      sellerId: `srv-${l.shopId}`,
      sellerName: l.details.sellerName ?? "Seller",
      sellerOrdersCompleted: l.details.sellerOrdersCompleted ?? 0,
      sellerReplyTime: l.details.sellerReplyTime ?? "Usually within a day",
      name: l.name,
      priceGHS: l.pricePesewas / 100,
      stockCount: l.stock,
      status: "live" as const,
      sourceType: "marketplace" as const,
    }));
  return [...remote, ...own];
}

export async function refreshListings(): Promise<void> {
  if (!useCatalogStore.getState().hasHydrated) return;
  try {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (!res.ok) return;
    const { products } = await res.json();
    useCatalogStore.setState((s) => ({ products: mergeListings(s.products, products) }));
  } catch {
    // no signal: keep what was last seen
  }
}
