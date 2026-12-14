"use client";

import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { StartShopping } from "@/components/shop/StartShopping";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductMasonry } from "@/components/ui/ProductMasonry";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { getProductById } from "@/lib/mock-data/catalog";

export default function WishlistPage() {
  const productIds = useWishlistStore((s) => s.productIds);

  const products = productIds
    .map((id) => getProductById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="pb-6">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-3">
        <Link href="/account" className="active:opacity-60 transition-opacity">
          <IconArrowLeft size={18} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Wishlist</h1>
      </div>

      {products.length === 0 ? (
        <StartShopping message="Nothing saved yet — tap the heart on any product to add it here." />
      ) : (
        <ProductMasonry items={products} className="px-3 md:px-5" renderItem={(product) => <ProductCard product={product} />} />
      )}
    </div>
  );
}
