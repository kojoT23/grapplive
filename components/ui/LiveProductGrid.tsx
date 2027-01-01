"use client";

import { PagedProductGrid } from "@/components/ui/PagedProductGrid";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { startingProducts as catalogProducts } from "@/lib/config/startingProducts";

// The buyer-facing product list (ROADMAP.md §16 phase 7n). Home, Categories and the category
// page used to read the static `catalogProducts` fixtures, so a product a seller added never
// appeared there; only the seller's own profile page read useCatalogStore. This reads the
// store (where seller add/edit writes) and shows only LIVE products: drafts, paused and
// out-of-stock listings stay with the seller. Until the store has loaded from localStorage it
// shows the static fixtures, so there is no empty flash on load (same idea as SellerProductGrid).
export function LiveProductGrid({
  category,
  subcategory,
  gridClassName,
  emptyText = "No products in this category yet.",
}: {
  category?: string;
  subcategory?: string;
  gridClassName?: string;
  emptyText?: string;
}) {
  const hasHydrated = useCatalogStore((s) => s.hasHydrated);
  const storeProducts = useCatalogStore((s) => s.products);

  const products = (hasHydrated ? storeProducts : catalogProducts).filter(
    (p) =>
      p.status === "live" &&
      (category === undefined || p.category === category) &&
      (subcategory === undefined || p.subcategory === subcategory),
  );

  if (products.length === 0) {
    return <p className="px-3 md:px-5 py-10 text-center text-xs text-gl-text-secondary">{emptyText}</p>;
  }

  return (
    <PagedProductGrid
      key={`${category ?? "all"}/${subcategory ?? "all"}`}
      products={products}
      gridClassName={gridClassName}
    />
  );
}
