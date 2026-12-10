"use client";

import { ProductCard } from "@/components/ui/ProductCard";
import { ProductMasonry } from "@/components/ui/ProductMasonry";
import { LoadMoreButton } from "@/components/ui/LoadMoreButton";
import { usePagedList } from "@/lib/hooks/usePagedList";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

const DEFAULT_GRID_CLASS = "px-3 md:px-5";

// The feed is two staggered columns (ProductMasonry, phase 7r). `gridClassName` replaces the
// default spacing around it (page padding) for a narrower place such as the right-hand pane
// of the Categories page (phase 7k).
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
      <ProductMasonry items={visible} className={gridClassName} renderItem={(product) => <ProductCard product={product} />} />
      {hasMore && <LoadMoreButton onClick={loadMore} />}
    </>
  );
}
