"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconDeviceMobile, IconLock, IconShieldCheck } from "@tabler/icons-react";
import { PeekScrollRow } from "@/components/ui/PeekScrollRow";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductMasonry } from "@/components/ui/ProductMasonry";
import { startingProducts as catalogProducts } from "@/lib/config/startingProducts";
import { categoryTree } from "@/lib/mock-data/categoryTree";
import { pickOfferProducts, pickTrending } from "@/lib/shop/startShopping";
import { useAppStore } from "@/lib/store/useAppStore";
import { useAuthModalStore } from "@/lib/store/useAuthModalStore";
import { useCartStore } from "@/lib/store/useCartStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useWishlistStore } from "@/lib/store/useWishlistStore";

// The "Start shopping" block under an empty cart, empty checkout and empty wishlist
// (ROADMAP.md §16 phase 7-B1). Those screens used to show one line and a button; this keeps
// the line and the button first, then gives the buyer somewhere to go: why buying here is
// safe, products open to offers, what is trending, the categories, and (only for a visitor
// who has not signed in) a quiet reminder that checkout and order tracking need an account.

const TRUST_POINTS = [
  { icon: IconShieldCheck, text: "Instant Confirm holds your payment until your order is delivered" },
  { icon: IconDeviceMobile, text: "Pay with Mobile Money, or cash on delivery" },
  { icon: IconLock, text: "Your 4-digit delivery PIN is the only way a rider can hand over your order" },
];

export function StartShopping({ message, extraAction }: { message: string; extraAction?: ReactNode }) {
  const hasHydrated = useCatalogStore((s) => s.hasHydrated);
  const storeProducts = useCatalogStore((s) => s.products);
  const cartItems = useCartStore((s) => s.items);
  const wishlistIds = useWishlistStore((s) => s.productIds);
  const isVerified = useAppStore((s) => s.isVerified);
  const sessionLoaded = useAppStore((s) => s.hasHydrated);
  const openSignIn = useAuthModalStore((s) => s.open);

  // Live products only; until the store has loaded from the device, the built-in samples are
  // used so the block does not flash empty (same idea as LiveProductGrid).
  const products = hasHydrated ? storeProducts : catalogProducts;
  const alreadyHave = [...cartItems.map((i) => i.productId), ...wishlistIds];
  const offerProducts = pickOfferProducts(products, alreadyHave);
  const trending = pickTrending(products, [...alreadyHave, ...offerProducts.map((p) => p.id)]);

  return (
    <div className="pb-6">
      <div className="px-3 md:px-5 py-8 text-center">
        <div className="text-[12px] text-gl-text-secondary mb-3">{message}</div>
        <div className="flex items-center justify-center gap-2">
          {extraAction}
          <Link
            href="/home"
            className="inline-block bg-gl-brand text-white text-xs font-semibold px-4 py-2 rounded-lg active:opacity-80 transition-opacity"
          >
            Browse products
          </Link>
        </div>
      </div>

      <ul className="mx-3 md:mx-5 mb-5 rounded-xl bg-gl-bg-muted px-3 py-2.5 flex flex-col gap-2">
        {TRUST_POINTS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2 text-xs text-gl-text">
            <Icon size={15} className="text-gl-green shrink-0 mt-px" aria-hidden="true" />
            <span>{text}</span>
          </li>
        ))}
      </ul>

      {offerProducts.length > 0 ? (
        <section className="mb-5">
          <h2 className="px-3 md:px-5 text-[13px] font-semibold text-gl-text">Make an offer</h2>
          <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2">These sellers will hear your price.</p>
          <PeekScrollRow>
            {offerProducts.map((product) => (
              <div key={product.id} className="w-40 shrink-0 snap-center">
                <ProductCard product={product} />
              </div>
            ))}
          </PeekScrollRow>
        </section>
      ) : null}

      {trending.length > 0 ? (
        <section className="mb-5">
          <h2 className="px-3 md:px-5 text-[13px] font-semibold text-gl-text mb-2">Trending now</h2>
          <ProductMasonry items={trending} className="px-3 md:px-5" renderItem={(product) => <ProductCard product={product} />} />
        </section>
      ) : null}

      <section className="mb-5">
        <h2 className="px-3 md:px-5 text-[13px] font-semibold text-gl-text mb-2">Shop by category</h2>
        <div className="flex flex-wrap gap-2 px-3 md:px-5">
          {categoryTree.map((main) => (
            <Link
              key={main.id}
              href={`/category/${main.id}`}
              className="px-3 py-2 rounded-full border border-gl-border-strong text-xs text-gl-text active:bg-gl-bg-muted transition-colors"
            >
              {main.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Only for a visitor who is not signed in, and only once the saved session has loaded,
          so a signed-in buyer never sees it flash. It says what signing in is for; it does not
          promise the cart will follow them to another device (nothing syncs before the backend). */}
      {sessionLoaded && !isVerified ? (
        <div className="mx-3 md:mx-5 rounded-xl border border-gl-border px-3 py-3 flex items-center justify-between gap-3">
          <span className="text-xs text-gl-text">Sign in to check out and track your orders</span>
          <button
            onClick={openSignIn}
            className="shrink-0 border border-gl-border-strong text-gl-text text-xs font-semibold px-3 py-2 rounded-lg active:bg-gl-bg-muted"
          >
            Sign in
          </button>
        </div>
      ) : null}
    </div>
  );
}
