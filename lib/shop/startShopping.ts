import type { CatalogProduct } from "@/lib/mock-data/catalog";

// Which products the "Start shopping" block shows under an empty cart, empty checkout and
// empty wishlist (ROADMAP.md §16 phase 7-B1). Pure, so the rules can be tested.
//
// Only LIVE products are ever shown (drafts, paused and out-of-stock listings stay with the
// seller), and a product the buyer already has in the cart or wishlist is left out, because
// pointing at it again is no help. The lists are short on purpose: this block sits under a
// one-line message, it is not a second home page.

export const OFFER_ROW_MAX = 8;
export const TRENDING_MAX = 6;

function isShoppable(p: CatalogProduct): boolean {
  return p.status === "live" && p.stockCount !== 0;
}

// Products whose seller takes offers. Newest-listed order is not known, so keep catalog order.
export function pickOfferProducts(
  products: CatalogProduct[],
  excludeIds: string[] = [],
  max: number = OFFER_ROW_MAX,
): CatalogProduct[] {
  const skip = new Set(excludeIds);
  return products.filter((p) => isShoppable(p) && p.allowOffers === true && !skip.has(p.id)).slice(0, max);
}

// "Trending" = most sold first, then best reviewed, then name (so the order never jumps
// around between renders). `unitsSold` is a fixture figure until there is a sales pipeline
// (see catalog.ts), so this is honest about being "popular", not a live sales chart.
export function pickTrending(
  products: CatalogProduct[],
  excludeIds: string[] = [],
  max: number = TRENDING_MAX,
): CatalogProduct[] {
  const skip = new Set(excludeIds);
  return products
    .filter((p) => isShoppable(p) && !skip.has(p.id))
    .sort(
      (a, b) =>
        (b.unitsSold ?? 0) - (a.unitsSold ?? 0) ||
        (b.reviewCount ?? 0) - (a.reviewCount ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, max);
}

export const ALSO_LIKE_MAX = 6;

// "You may also like" under a cart that has items: live products from the same main
// categories as what is in the cart come first (most sold first), then other trending
// products to fill up. Anything already in the cart is left out.
export function pickAlsoLike(
  products: CatalogProduct[],
  cartProductIds: string[],
  max: number = ALSO_LIKE_MAX,
): CatalogProduct[] {
  const inCart = new Set(cartProductIds);
  const categories = new Set(products.filter((p) => inCart.has(p.id)).map((p) => p.category));
  const ranked = pickTrending(products, cartProductIds, products.length);
  const same = ranked.filter((p) => categories.has(p.category));
  const rest = ranked.filter((p) => !categories.has(p.category));
  return [...same, ...rest].slice(0, max);
}
