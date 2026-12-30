"use client";

import { formatMoney } from "@/lib/money";
import { useState } from "react";
import Link from "next/link";
import { IconSearch, IconPlus } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { usePagedList } from "@/lib/hooks/usePagedList";
import { LoadMoreButton } from "@/components/ui/LoadMoreButton";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { ListingSignIn } from "@/components/sync/ListingSignIn";
import { sellerTabs } from "@/lib/nav/seller-tabs";
import type { CatalogProduct, ProductStatus } from "@/lib/mock-data/catalog";
import { isOnSale, stockLevel } from "@/lib/seller/storeTools";
import { useNow } from "@/lib/hooks/useNow";

function formatGHS(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

const statusStyles: Record<ProductStatus, { label: string; bg: string; text: string }> = {
  live: { label: "Live", bg: "bg-gl-green-soft-bg", text: "text-gl-green-soft-text" },
  draft: { label: "Draft", bg: "bg-gl-amber-soft-bg", text: "text-gl-amber-soft-text" },
  out_of_stock: { label: "Out of stock", bg: "bg-gl-bg-muted", text: "text-gl-text-secondary" },
  paused: { label: "Paused", bg: "bg-gl-bg-muted", text: "text-gl-text-secondary" },
};

function ProductRow({ product }: { product: CatalogProduct }) {
  const style = statusStyles[product.status];
  const level = stockLevel(product);
  const now = useNow();
  const onSale = isOnSale(product, now);

  const detailLine = product.draftNote
    ? product.draftNote
    : product.isResellerItem && product.resellerMarkupGHS
    ? `${formatGHS(product.priceGHS)} · Reseller · GHS ${product.resellerMarkupGHS} markup`
    : `${formatGHS(product.priceGHS)} · ${product.stockCount ?? 0} in stock`;

  return (
    <Link
      href={`/products/${product.id}`}
      className="flex items-center gap-2 py-1.5 border-b border-gl-bg-muted last:border-b-0 transition-colors active:bg-gl-bg-muted"
    >
      <div className="w-[34px] h-[34px] bg-gl-bg-placeholder rounded-md shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs text-gl-text truncate">{product.name}</div>
        <div className="text-xs text-gl-text-secondary truncate">{detailLine}</div>
      </div>
      {onSale && (
        <span className="text-xs px-1.5 py-0.5 rounded bg-gl-brand-soft-bg text-gl-brand-soft-text shrink-0">
          -{product.discountPercent}%
        </span>
      )}
      {level === "low" && product.status === "live" && (
        <span className="text-xs px-1.5 py-0.5 rounded bg-gl-amber-soft-bg text-gl-amber-soft-text shrink-0">Low</span>
      )}
      <span className={`text-xs px-1.5 py-0.5 rounded ${style.bg} ${style.text} shrink-0`}>
        {style.label}
      </span>
    </Link>
  );
}

export default function ProductsPage() {
  const { isChecking } = useRequireAuth("sell");
  const currentSellerId = useCurrentSellerId();
  const products = useCatalogStore((s) => s.products);
  const [query, setQuery] = useState("");

  // Computed (and paged) above the early return — usePagedList is a hook,
  // so it must run on every render in the same order.
  const filtered = products
    .filter((p) => p.sellerId === currentSellerId)
    .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
  const { visible: visibleProducts, hasMore, loadMore } = usePagedList(filtered);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  return (
    <div className="pb-16">
      <div className="flex items-center justify-between px-3 md:px-5 pt-3.5 pb-2">
        <h1 className="text-[14px] font-semibold text-gl-text">Products</h1>
        <Link
          href="/products/new"
          className="bg-gl-brand text-white rounded-md px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 transition-opacity active:opacity-80"
        >
          <IconPlus size={12} />
          Add
        </Link>
      </div>

      <ListingSignIn />

      <div className="mx-3 md:mx-5 mb-2 bg-gl-bg-muted rounded-lg px-2.5 py-1.5 flex items-center gap-1">
        <IconSearch size={12} className="text-gl-text-secondary shrink-0" />
        <input
          type="text"
          placeholder="Search products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-transparent text-xs text-gl-text placeholder:text-gl-text-secondary outline-none flex-1"
        />
      </div>

      <div className="px-3 md:px-5">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-gl-text-secondary">
            {query ? `No products match "${query}"` : "No products yet."}
          </div>
        ) : (
          visibleProducts.map((product) => <ProductRow key={product.id} product={product} />)
        )}
        {hasMore && <LoadMoreButton onClick={loadMore} />}
      </div>

      <TabBar tabs={sellerTabs} activeHref="/products" />
    </div>
  );
}
