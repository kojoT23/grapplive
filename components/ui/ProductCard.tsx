"use client";

import { isRemoteId } from "@/lib/sync/listings";
import Image from "next/image";
import Link from "next/link";
import {
  IconHeart,
  IconShieldCheck,
  IconPackage,
  IconStar,
  IconStarFilled,
  IconShoppingCartPlus,
} from "@tabler/icons-react";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useCartStore } from "@/lib/store/useCartStore";
import { useGrappStoreCartStore } from "@/lib/store/useGrappStoreCartStore";
import { useAuthGate } from "@/lib/hooks/useAuthGate";
import type { CatalogProduct, VerifiedTier } from "@/lib/mock-data/catalog";
import { cardPhotoRatio } from "@/lib/ui/cardLayout";

type BadgeInfo = { label: string; icon: typeof IconShieldCheck; iconClass: string };

// Neutral white pill + a colored icon, not a colored chip — one quiet
// trust signal instead of a loud badge competing with the rest of the
// card. Colors still map to the same meaning (green = verified, navy =
// import, amber = top seller) but carried by the icon alone.
const badgeConfig: Record<VerifiedTier, BadgeInfo> = {
  verified_producer: {
    label: "Verified",
    icon: IconShieldCheck,
    iconClass: "text-gl-green",
  },
  trusted_import: {
    label: "Import",
    icon: IconPackage,
    iconClass: "text-gl-navy",
  },
  top_seller: {
    label: "Top seller",
    icon: IconStar,
    iconClass: "text-gl-amber",
  },
};

type ProductCardProps = {
  product: CatalogProduct;
  soldToday?: number;
  imageSrc?: string;
  flipOnHover?: boolean;
};

export function ProductCard({ product, soldToday, imageSrc: imageSrcOverride, flipOnHover }: ProductCardProps) {
  // Explicit imageSrc (used by the curated GrappStore illustration lookup)
  // wins; otherwise fall back to the product's own uploaded photo. Most
  // marketplace/seller products have neither, so the woven placeholder
  // still applies to them.
  const imageSrc = imageSrcOverride ?? product.images?.[0];
  const hasHydrated = useWishlistStore((s) => s.hasHydrated);
  const isWishlistedRaw = useWishlistStore((s) => s.isWishlisted(product.id));
  const isWishlisted = hasHydrated && isWishlistedRaw;

  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const addToMarketplaceCart = useCartStore((s) => s.addItem);
  const addToGrappStoreCart = useGrappStoreCartStore((s) => s.addItem);
  const requireAuth = useAuthGate();

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    requireAuth(() => toggleWishlist(product.id));
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    requireAuth(() => {
      if (product.sourceType === "grapplive") {
        addToGrappStoreCart(product.id, 1);
      } else {
        addToMarketplaceCart(product.id, 1);
      }
    });
  };

  const badge = product.verifiedTier ? badgeConfig[product.verifiedTier] : null;
  const BadgeIcon = badge?.icon;
  const isOfficial = product.sourceType === "grapplive";
  const linkBase = isOfficial ? "/grappstore/product" : "/product";
  // Unique per card so multiple cards on one page don't collide on the
  // SVG pattern id.
  const weaveId = `pc-weave-${product.id}`;

  // Two card families, one component. GRAPPlive sellers' cards are borderless; GrappStore (the
  // official store) cards carry a thin border and keep the solid orange cart button. The photo
  // has its own height per product (lib/ui/cardLayout.ts), which staggers the feed like Taobao's.
  // The rows under the photo stay fixed (name 2 lines, seller or rating line, price row,
  // old-price row), so a rating or a discount never changes a card's height (ROADMAP.md §16
  // phases 7i and 7r).
  const imageBlock = (
    <div
      className={`relative overflow-hidden ${imageSrc ? "bg-white" : "bg-gl-page-bg"}`}
      style={{ aspectRatio: `1 / ${cardPhotoRatio(product.id)}` }}
    >
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt={product.name}
          fill
          sizes="200px"
          className="object-cover transition-transform duration-400 ease-out group-hover:scale-105"
          unoptimized
        />
      ) : (
        // A quiet woven texture on a soft warm tint (no animated grey block), so a product
        // without a photo yet still reads as this store's look (ankara/kente-adjacent).
        <svg className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none" preserveAspectRatio="none">
          <defs>
            <pattern id={weaveId} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="12" stroke="currentColor" strokeWidth="1.5" />
              <line x1="6" y1="0" x2="6" y2="12" stroke="currentColor" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${weaveId})`} className="text-gl-text" />
        </svg>
      )}
      {badge && BadgeIcon ? (
        <span className="absolute top-2 left-2 bg-white/95 text-gl-text text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
          <BadgeIcon size={10} className={badge.iconClass} />
          {badge.label}
        </span>
      ) : null}
      {soldToday ? (
        <span className="absolute bottom-2 left-2 bg-black/60 text-white text-xs font-medium px-1.5 py-0.5 rounded-md">
          {soldToday} sold today
        </span>
      ) : null}
      <button
        onClick={handleToggleWishlist}
        className="absolute bottom-1.5 right-1.5 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center transition-transform duration-150 ease-out active:scale-90"
        aria-label="Toggle wishlist"
        aria-pressed={isWishlisted}
      >
        <IconHeart
          size={16}
          className={isWishlisted ? "text-gl-brand fill-gl-brand" : "text-gl-text-secondary"}
        />
      </button>
    </div>
  );

  const detailsBlock = (
    <div className="px-2.5 pt-2 pb-2.5">
      {/* Name: always two lines tall, so the rows below start at the same height on every card. */}
      <div className="text-[13px] text-gl-text leading-[18px] line-clamp-2 h-9">{product.name}</div>

      {/* One fixed line: the official store's label, or the seller and their rating. */}
      <div className="h-4 mt-1 flex items-center gap-1 text-xs text-gl-text-secondary min-w-0">
        {isOfficial ? (
          <>
            <IconShieldCheck size={12} className="text-gl-green shrink-0" />
            <span className="truncate">GrappStore official</span>
          </>
        ) : (
          <>
            {product.rating != null ? (
              <>
                <IconStarFilled size={11} className="text-gl-amber shrink-0" />
                <span className="shrink-0">
                  {product.rating.toFixed(1)}
                  {product.reviewCount ? ` (${product.reviewCount})` : ""}
                </span>
                <span aria-hidden="true">·</span>
              </>
            ) : null}
            <span className="truncate">{product.sellerName}</span>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 mt-1.5">
        <div className="text-base font-bold text-gl-brand tracking-tight">GHS {product.priceGHS}</div>
        {!isRemoteId(product.id) && (
        <button
          onClick={handleQuickAdd}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-150 ease-out active:scale-90 shrink-0 ${
            isOfficial ? "bg-gl-brand text-white" : "bg-gl-brand-soft-bg text-gl-brand"
          }`}
          aria-label="Add to cart"
        >
          <IconShoppingCartPlus size={17} />
        </button>
        )}
      </div>

      {/* The old price and the saving have a row of their own that is always there (empty when
          there is no discount), so a discounted card is no taller than a plain one. */}
      <div className="h-4 mt-0.5 flex items-center gap-x-1.5 whitespace-nowrap overflow-hidden">
        {product.originalPriceGHS ? (
          <>
            <span className="text-xs text-gl-text-muted line-through">GHS {product.originalPriceGHS}</span>
            {product.discountPercent ? (
              <span className="text-xs font-semibold text-gl-green">Save {product.discountPercent}%</span>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );

  const cardShape = isOfficial
    ? "bg-white rounded-xl border border-gl-border"
    : "bg-white rounded-2xl";

  if (flipOnHover) {
    // Both faces sit in the same grid cell, so the card is as tall as its front face
    // (no fixed pixel height to get wrong when the photo shape changes).
    return (
      <Link href={`${linkBase}/${product.id}`} className="group block [perspective:1000px]">
        <div className="grid transition-transform duration-500 ease-out [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
          <div className={`col-start-1 row-start-1 overflow-hidden [backface-visibility:hidden] ${cardShape}`}>
            {imageBlock}
            {detailsBlock}
          </div>
          <div className="col-start-1 row-start-1 bg-gl-brand rounded-xl p-3 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div>
              <div className="text-[13px] font-semibold text-white leading-snug line-clamp-3 mb-2">
                {product.name}
              </div>
              {product.rating != null ? (
                <div className="flex items-center gap-1 mb-1.5">
                  <IconStarFilled size={11} className="text-white" />
                  <span className="text-xs text-white/85">
                    {product.rating.toFixed(1)}
                    {product.reviewCount ? ` (${product.reviewCount})` : ""}
                  </span>
                </div>
              ) : null}
              <div className="text-base font-bold text-white">GHS {product.priceGHS}</div>
              {product.originalPriceGHS ? (
                <div className="text-xs text-white/70 line-through">GHS {product.originalPriceGHS}</div>
              ) : null}
            </div>
            <button
              onClick={handleQuickAdd}
              className="w-full bg-white text-gl-brand text-xs font-semibold py-2.5 rounded-md transition-transform duration-150 ease-out active:scale-95 flex items-center justify-center gap-1.5"
            >
              <IconShoppingCartPlus size={14} />
              Add to cart
            </button>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`${linkBase}/${product.id}`}
      className={`group overflow-hidden relative block transition-transform duration-200 ease-out active:scale-[0.98] ${cardShape}`}
    >
      {imageBlock}
      {detailsBlock}
    </Link>
  );
}
