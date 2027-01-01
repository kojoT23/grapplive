"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { startingProducts as catalogProducts } from "@/lib/config/startingProducts";
import { layoutMultiPoster, layoutProductPoster, POSTER_SIZE, posterCaption } from "@/lib/seller/poster";
import { shopLink, type ReferralSource } from "@/lib/seller/referral";
import { currentHandleOf } from "@/lib/seller/shopHandle";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { PictureShare } from "@/components/seller/PictureShare";
import { PlatformChips } from "@/components/seller/PlatformChips";

const subscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(subscribe, () => window.location.origin, () => "");

// Status poster (ROADMAP.md §16 phase 7q): pick a product, pick where you will post it, and
// share a ready picture (photo, price, shop name, QR code) with a caption holding the link.
export default function PosterPage() {
  const { isChecking } = useRequireAuth("sell");
  const origin = useOrigin();
  const sellerId = useCurrentSellerId();
  const shopName = useCurrentSellerName() || "My shop";
  const hydrated = useCatalogStore((s) => s.hasHydrated);
  const stored = useCatalogStore((s) => s.products);
  const [picked, setPicked] = useState<string[]>([]);
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  const [platform, setPlatform] = useState<ReferralSource>("whatsapp");

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const mine = (hydrated ? stored : catalogProducts).filter((p) => p.sellerId === sellerId && p.status === "live");
  // Nothing ticked yet means the first product.
  const chosen = mine.filter((p) => picked.includes(p.id));
  const products = chosen.length ? chosen : mine.slice(0, 1);
  const product = products[0];
  const single = products.length === 1;
  // One product links to itself; several link to the shop.
  const handle = identity ? currentHandleOf(identity) : "";
  const link = !product
    ? ""
    : single
      ? `${origin}/product/${product.id}?ref=${platform}`
      : handle
        ? shopLink(origin, handle, platform)
        : `${origin}/seller/${sellerId}?ref=${platform}`;
  const toggle = (id: string) => {
    const now = products.map((p) => p.id);
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    if (next.length >= 1 && next.length <= 3) setPicked(next);
  };

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-1">
        <Link href="/promote" aria-label="Back to Promote" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Status poster</h1>
      </div>

      {!product ? (
        <p className="px-3 md:px-5 pt-2 text-xs text-gl-text-secondary">
          You have no live products yet. Add a product and set it to Live, then come back to make a poster.
        </p>
      ) : (
        <div className="px-3 md:px-5 pt-2 flex flex-col gap-3">
          <fieldset>
            <legend className="text-xs font-semibold text-gl-text-secondary mb-1">Products (up to 3)</legend>
            <div className="max-h-48 overflow-y-auto border border-gl-border rounded-lg px-2">
              {mine.map((p) => (
                <label key={p.id} className="flex items-center gap-2 py-2 text-xs text-gl-text border-b border-gl-border">
                  <input type="checkbox" checked={products.includes(p)} disabled={!products.includes(p) && products.length >= 3} onChange={() => toggle(p.id)} className="w-5 h-5 accent-gl-brand" />
                  {p.name}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <div className="text-xs font-semibold text-gl-text-secondary mb-1">Where will you post it?</div>
            <PlatformChips value={platform} onChange={setPlatform} />
          </div>

          <PictureShare
            size={POSTER_SIZE}
            link={link}
            caption={single ? posterCaption(product, link) : `${shopName}: ${products.map((p) => p.name).join(", ")}\nOrder here: ${link}`}
            filename={`${product.id}-poster.png`}
            specKey={`${shopName}|${products.map((p) => `${p.id}:${p.name}:${p.priceGHS}:${p.originalPriceGHS ?? ""}:${p.images?.[0]?.length ?? 0}`).join("|")}`}
            label={`Poster for ${products.map((p) => p.name).join(", ")}`}
            build={(measure, qr) =>
              single
                ? layoutProductPoster(
                    { name: product.name, priceGHS: product.priceGHS, originalPriceGHS: product.originalPriceGHS, shopName, imageSrc: product.images?.[0], qr },
                    measure,
                  )
                : layoutMultiPoster({ shopName, items: products.map((p) => ({ name: p.name, priceGHS: p.priceGHS, imageSrc: p.images?.[0] })), qr }, measure)
            }
          />
        </div>
      )}
    </div>
  );
}
