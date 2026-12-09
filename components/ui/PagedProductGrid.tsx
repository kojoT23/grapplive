"use client";

import { ProductCard } from "@/components/ui/ProductCard";
import { LoadMoreButton } from "@/components/ui/LoadMoreButton";
import { usePagedList } from "@/lib/hooks/usePagedList";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const DEFAULT_GRID_CLASS = "grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3 px-3 md:px-5";

// `gridClassName` replaces the default grid (two columns, page padding) for a narrower
// place such as the right-hand pane of the Categories page (phase 7k).
export function PagedProductGrid({
  products,
  pageSize,
  gridClassName = DEFAULT_GRID_CLASS,
}: {
  products: CatalogProduct[];
  pageSize?: number;
  gridClassName?: string;
}) {
  const { visible, hasMore, loadMore } = usePagedList(products, pageSize);

  return (
    <>
      <div className={gridClassName}>
        {visible.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
      {hasMore && <LoadMoreButton onClick={loadMore} />}
    </>
  );
}
