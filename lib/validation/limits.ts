// Limits and checks for numbers and names a person can type (ROADMAP.md §16 phase 7-B16).
// The screens only checked "more than 0", so the stores accepted NaN, "1e999" (Infinity), negative
// or fractional quantities, three-decimal prices and fractional stock. These rules live next to
// the data so no screen, and later no server, has to remember them.

export const MAX_PRICE_GHS = 1_000_000;
export const MAX_STOCK = 100_000;
export const MAX_CART_QTY = 99;
export const NAME_MAX = 120;

const hasAtMostTwoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

// A whole number of items from 1 to MAX_CART_QTY (more than that is cut back), or null if it is not a usable quantity.
export function cleanQuantity(q: number): number | null {
  if (!Number.isFinite(q) || q < 1) return null;
  return Math.min(Math.floor(q), MAX_CART_QTY);
}

export function moneyProblem(n: number, what = "price"): string | null {
  if (!Number.isFinite(n) || n <= 0) return `Enter a ${what} above 0.`;
  if (n > MAX_PRICE_GHS) return `The ${what} can't be more than GHS ${MAX_PRICE_GHS.toLocaleString("en-GH")}.`;
  if (!hasAtMostTwoDecimals(n)) return `Use at most two decimal places (pesewas) for the ${what}.`;
  return null;
}

export function stockProblem(n: number): string | null {
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return "Stock must be a whole number, 0 or more.";
  if (n > MAX_STOCK) return `Stock can't be more than ${MAX_STOCK.toLocaleString("en-GH")}.`;
  return null;
}

type ProductFields = { name: string; priceGHS: number; stockCount: number; allowOffers?: boolean; minOfferGHS?: number };

// The first thing wrong with a product a seller is saving, or null. With `strictMinOffer` off, a
// lowest offer that is not below the price is allowed through (the catalog store quietly drops it
// and keeps offers on, e.g. after a price cut); the screens leave it on so the seller is told.
export function productProblem(p: ProductFields, options: { strictMinOffer?: boolean } = {}): string | null {
  const strictMinOffer = options.strictMinOffer ?? true;
  const name = p.name.trim();
  if (name.length === 0) return "Give the product a name.";
  if (name.length > NAME_MAX) return `The name can be at most ${NAME_MAX} characters.`;
  const price = moneyProblem(p.priceGHS, "price");
  if (price) return price;
  const stock = stockProblem(p.stockCount);
  if (stock) return stock;
  if (p.allowOffers && p.minOfferGHS !== undefined) {
    const min = moneyProblem(p.minOfferGHS, "lowest offer");
    if (min) return min;
    if (strictMinOffer && p.minOfferGHS >= p.priceGHS) return "The lowest offer must be below the price.";
  }
  return null;
}
