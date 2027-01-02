"use client";

import { formatMoney, roundMoney } from "@/lib/money";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconMinus, IconPlus, IconTrash } from "@tabler/icons-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { OnlineBag } from "@/components/sync/OnlineBag";
import { useOnlineBag } from "@/lib/sync/onlineBag";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useNow } from "@/lib/hooks/useNow";
import { lineUnitPrice } from "@/lib/offers/rules";
import Image from "next/image";
import { StartShopping } from "@/components/shop/StartShopping";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductMasonry } from "@/components/ui/ProductMasonry";
import { startingProducts as catalogProducts } from "@/lib/config/startingProducts";
import { pickAlsoLike } from "@/lib/shop/startShopping";

function formatGHS(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

export default function CartPage() {
  const inBag = useOnlineBag((s) => Object.keys(s.items).length);
  const inCart = useCartStore((s) => s.items.length);
  return (
    <>
      <OnlineBag />
      {/* An empty older cart is hidden when other sellers' items are waiting. */}
      {(inCart > 0 || inBag === 0) && <Cart />}
    </>
  );
}

function Cart() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  // Products come from the live catalog (what sellers have added and edited), the same source
  // checkout uses; the cart page used to read the built-in samples, so a seller-added product
  // vanished from it. Prices honour an agreed offer (phase 7y).
  const products = useCatalogStore((s) => s.products);
  const offers = useOffersStore((s) => s.offers);
  const phone = useAppStore((s) => s.phone);
  const now = useNow();

  const lineItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const price = lineUnitPrice({ offerId: item.offerId, product, offers, buyerPhone: phone, now });
      return { ...item, product, ...price };
    })
    .filter((i): i is NonNullable<typeof i> => i !== null);

  // Under the cart: live products like the ones in it (same categories first).
  const hasHydrated = useCatalogStore((s) => s.hasHydrated);
  const alsoLike = pickAlsoLike(hasHydrated ? products : catalogProducts, lineItems.map((i) => i.product.id));

  const total = roundMoney(lineItems.reduce((sum, i) => sum + i.unitGHS * i.quantity, 0));

  return (
    <div className="pb-4">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <button onClick={() => router.back()} className="active:opacity-60 transition-opacity" aria-label="Back">
          <IconArrowLeft size={16} className="text-gl-text" />
        </button>
        <h1 className="text-[14px] font-semibold text-gl-text">Cart</h1>
      </div>

      {lineItems.length === 0 ? (
        <StartShopping message="Your cart is empty" />
      ) : (
        <>
          <div className="px-3 md:px-5">
            {lineItems.map(({ product, quantity, unitGHS, offerApplied, offerLost }) => (
              <div
                key={product.id}
                className="flex items-center gap-2.5 py-2.5 border-b border-gl-bg-muted last:border-b-0"
              >
                <Link
                  href={product.sourceType === "grapplive" ? `/grappstore/product/${product.id}` : `/product/${product.id}`}
                  className="relative w-14 h-14 rounded-lg shrink-0 overflow-hidden gl-shimmer"
                  aria-label={product.name}
                >
                  {product.images?.[0] ? (
                    <Image src={product.images[0]} alt={product.name} fill sizes="56px" className="object-cover" unoptimized />
                  ) : null}
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-gl-text truncate">{product.name}</div>
                  <div className="text-xs font-semibold text-gl-text mb-1.5">
                    {formatGHS(unitGHS)}
                    {offerApplied && <span className="ml-1.5 font-normal text-gl-green">Agreed price</span>}
                  </div>
                  {offerLost && (
                    <div className="text-xs text-gl-amber-soft-text mb-1.5">Your agreed price ended, so this is the listed price.</div>
                  )}
                  {/* Bumped from w-6 h-6 to w-8 h-8 and added aria-labels —
                      matched exactly to the GrappStore cart's equivalent
                      buttons, which had labels but no real tap area. Same
                      pattern now applies to both carts. */}
                  {offerApplied ? (
                    <div className="text-xs text-gl-text-secondary">1 item at your agreed price</div>
                  ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 rounded-full border border-gl-border-strong flex items-center justify-center active:bg-gl-bg-muted transition-colors"
                    >
                      <IconMinus size={14} />
                    </button>
                    <span className="text-xs text-gl-text w-4 text-center">{quantity}</span>
                    <button
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-8 h-8 rounded-full border border-gl-border-strong flex items-center justify-center active:bg-gl-bg-muted transition-colors"
                    >
                      <IconPlus size={14} />
                    </button>
                  </div>
                  )}
                </div>
                <button
                  onClick={() => removeItem(product.id)}
                  aria-label="Remove item"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gl-text-muted active:bg-gl-bg-muted active:text-gl-red transition-colors shrink-0"
                >
                  <IconTrash size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="px-3 md:px-5 pt-3 mt-2 border-t border-gl-border">
            <div className="flex justify-between items-center mb-3">
              <span className="text-[12px] text-gl-text-secondary">Total</span>
              <span className="text-[16px] font-semibold text-gl-text">{formatGHS(total)}</span>
            </div>
            <button
              onClick={() => router.push("/checkout")}
              className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-80 transition-opacity"
            >
              Continue to checkout
            </button>
          </div>

          {alsoLike.length > 0 ? (
            <section className="mt-6">
              <h2 className="px-3 md:px-5 text-[13px] font-semibold text-gl-text mb-2">You may also like</h2>
              <ProductMasonry items={alsoLike} className="px-3 md:px-5" renderItem={(product) => <ProductCard product={product} />} />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
