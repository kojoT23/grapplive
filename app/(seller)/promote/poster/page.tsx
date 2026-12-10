"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { catalogProducts } from "@/lib/mock-data/catalog";
import { layoutProductPoster, POSTER_SIZE, posterCaption } from "@/lib/seller/poster";
import type { ReferralSource } from "@/lib/seller/referral";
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
  const [pickedId, setPickedId] = useState("");
  const [platform, setPlatform] = useState<ReferralSource>("whatsapp");

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const mine = (hydrated ? stored : catalogProducts).filter((p) => p.sellerId === sellerId && p.status === "live");
  const product = mine.find((p) => p.id === pickedId) ?? mine[0];
  const link = product ? `${origin}/product/${product.id}?ref=${platform}` : "";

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
          <label className="block">
            <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Product</span>
            <select
              value={product.id}
              onChange={(e) => setPickedId(e.target.value)}
              className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
            >
              {mine.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <div>
            <div className="text-xs font-semibold text-gl-text-secondary mb-1">Where will you post it?</div>
            <PlatformChips value={platform} onChange={setPlatform} />
          </div>

          <PictureShare
            size={POSTER_SIZE}
            link={link}
            caption={posterCaption(product, link)}
            filename={`${product.id}-poster.png`}
            specKey={`${product.id}|${product.name}|${product.priceGHS}|${product.originalPriceGHS ?? ""}|${shopName}|${product.images?.[0]?.length ?? 0}`}
            label={`Poster for ${product.name}`}
            build={(measure, qr) =>
              layoutProductPoster(
                {
                  name: product.name,
                  priceGHS: product.priceGHS,
                  originalPriceGHS: product.originalPriceGHS,
                  shopName,
                  imageSrc: product.images?.[0],
                  qr,
                },
                measure,
              )
            }
          />
        </div>
      )}
    </div>
  );
}
