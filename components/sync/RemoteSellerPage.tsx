"use client";

// A real seller from another phone (ROADMAP.md phase 8-21), built only from their
// live listings: no ratings or order counts are shown that the server has not counted.
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { PagedProductGrid } from "@/components/ui/PagedProductGrid";
import { useCatalogStore } from "@/lib/store/useCatalogStore";

export function RemoteSellerPage({ sellerId }: { sellerId: string }) {
  const ready = useCatalogStore((s) => s.hasHydrated);
  const all = useCatalogStore((s) => s.products);
  const products = all.filter((p) => p.sellerId === sellerId && p.status === "live");

  return (
    <div className="pb-6">
      <div className="px-3 md:px-5 pt-3.5 pb-3">
        <Link href="/home" className="flex items-center gap-1 text-xs text-gl-text-secondary mb-3 active:opacity-60">
          <IconArrowLeft size={14} aria-hidden="true" /> Back
        </Link>
        {ready && (
          <>
            <h1 className="text-[15px] font-semibold text-gl-text">{products[0]?.sellerName ?? "Seller"}</h1>
            <p className="text-xs text-gl-text-secondary">
              {products.length ? `${products.length} listing${products.length === 1 ? "" : "s"}. Open one to contact the seller.` : "Nothing listed right now."}
            </p>
          </>
        )}
      </div>
      {ready && products.length > 0 && <PagedProductGrid key={sellerId} products={products} />}
    </div>
  );
}
