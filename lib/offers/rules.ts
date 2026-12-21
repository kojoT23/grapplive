import { roundMoney } from "@/lib/money";
import type { CatalogProduct } from "@/lib/mock-data/catalog";

// "Make an Offer" (ROADMAP.md §16 phase 7y, after AGENTS.md §6.3 and the blueprint's Figure 1).
// The flow is: buyer offers, seller accepts, counters or declines, the buyer accepts a counter,
// then the buyer checks out at the agreed price and the order is a normal order (negotiation
// never bypasses the platform's own record of the sale). Pure rules, no screen and no store.
//
// Decisions made here (change them in one place):
//  - The seller has OFFER_TTL_HOURS to answer, the buyer the same to answer a counter, and an
//    agreed price is good for AGREED_TTL_HOURS to check out. After that it quietly expires.
//  - An agreed price is for ONE item. The seller's minimum (if set) is never shown to buyers:
//    an offer under it is turned away with "too low", so buyers can't read the floor off it.
//  - A buyer has one live offer per product, and after a decline must offer MORE than the
//    declined amount, so declined offers can't be spammed.
//  - The agreed price is for the item only; delivery is charged as usual at checkout.

export const OFFER_TTL_HOURS = 24;
export const AGREED_TTL_HOURS = 24;
const HOUR = 60 * 60 * 1000;

export type OfferStatus = "pending" | "countered" | "accepted" | "declined" | "withdrawn" | "used";
export type ShownStatus = OfferStatus | "expired";

export type PriceOffer = {
  id: string;
  productId: string;
  sellerId: string;
  buyerPhone: string;
  listPriceGHS: number; // the product's price when the offer was made
  offeredGHS: number;
  counterGHS?: number;
  agreedGHS?: number; // set when accepted: the offer, or the counter the buyer accepted
  buyerNote?: string;
  sellerNote?: string;
  status: OfferStatus;
  createdAt: number;
  updatedAt: number;
  expiresAt: number; // when the side that has to act runs out of time
};

export const round2 = roundMoney;
export const NOTE_MAX = 140;

export const expiryFor = (status: "pending" | "countered" | "accepted", from: number) =>
  from + (status === "accepted" ? AGREED_TTL_HOURS : OFFER_TTL_HOURS) * HOUR;

const OPEN: OfferStatus[] = ["pending", "countered", "accepted"];

export function statusOf(offer: PriceOffer, now: number): ShownStatus {
  return OPEN.includes(offer.status) && now >= offer.expiresAt ? "expired" : offer.status;
}

// Still going: waiting for someone, or agreed and not yet used.
export const isLive = (offer: PriceOffer, now: number) => OPEN.includes(statusOf(offer, now) as OfferStatus);

const hasMoreThanTwoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) > 1e-6;

export function offerProblem(input: {
  product: Pick<CatalogProduct, "allowOffers" | "priceGHS" | "minOfferGHS">;
  amountGHS: number;
  buyerPhone: string;
  productId: string;
  existing: PriceOffer[];
  now: number;
}): string | null {
  const { product, amountGHS, existing, now } = input;
  if (!product.allowOffers) return "The seller doesn't take offers on this product.";
  if (!Number.isFinite(amountGHS) || amountGHS <= 0) return "Enter the amount you want to pay.";
  if (hasMoreThanTwoDecimals(amountGHS)) return "Use at most two decimal places (pesewas).";
  if (amountGHS >= product.priceGHS) return "Offer less than the listed price. To pay the listed price, add it to your cart.";
  if (product.minOfferGHS !== undefined && amountGHS < product.minOfferGHS) return "That offer is too low for this product. Try a higher amount.";

  const mine = existing.filter((o) => o.buyerPhone === input.buyerPhone && o.productId === input.productId);
  if (mine.some((o) => isLive(o, now))) return "You already have an offer going on this product.";
  const lastDeclined = mine.filter((o) => o.status === "declined").sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (lastDeclined && amountGHS <= lastDeclined.offeredGHS) return `Offer more than your last offer (GHS ${lastDeclined.offeredGHS.toFixed(2)}).`;
  return null;
}

// The seller's counter has to sit between the buyer's offer and the listed price.
export function counterProblem(offer: PriceOffer, counterGHS: number): string | null {
  if (!Number.isFinite(counterGHS) || counterGHS <= 0) return "Enter your counter price.";
  if (hasMoreThanTwoDecimals(counterGHS)) return "Use at most two decimal places (pesewas).";
  if (counterGHS <= offer.offeredGHS) return "A counter must be higher than the buyer's offer. To take their offer, tap Accept.";
  if (counterGHS >= offer.listPriceGHS) return "A counter must be lower than the listed price. To keep the price, tap Decline.";
  return null;
}

// What this offer lets the buyer pay for the product, or undefined when it can't be used
// (not agreed, already used, expired, someone else's, another product's).
export function agreedPriceFor(offers: PriceOffer[], offerId: string | undefined, productId: string, buyerPhone: string, now: number): number | undefined {
  if (!offerId) return undefined;
  const o = offers.find((x) => x.id === offerId);
  if (!o || o.productId !== productId || o.buyerPhone !== buyerPhone) return undefined;
  return statusOf(o, now) === "accepted" ? o.agreedGHS : undefined;
}

// The price of one cart line: the agreed price when the line carries a usable offer, otherwise
// the listed price. `offerLost` says the line HAD an offer that can no longer be used (it
// expired or was used), so the screen can tell the buyer instead of changing the price silently.
export function lineUnitPrice(input: {
  offerId?: string;
  product: Pick<CatalogProduct, "id" | "priceGHS">;
  offers: PriceOffer[];
  buyerPhone: string;
  now: number;
}): { unitGHS: number; offerApplied: boolean; offerLost: boolean } {
  const agreed = agreedPriceFor(input.offers, input.offerId, input.product.id, input.buyerPhone, input.now);
  if (agreed !== undefined) return { unitGHS: Math.min(agreed, input.product.priceGHS), offerApplied: true, offerLost: false };
  return { unitGHS: input.product.priceGHS, offerApplied: false, offerLost: Boolean(input.offerId) };
}

// A product's offer settings, tidied before saving: no minimum without offers on, and a
// minimum has to be a real amount below the price.
export function normalizeOfferSettings(input: { allowOffers?: boolean; minOfferGHS?: number; priceGHS: number }): { allowOffers?: true; minOfferGHS?: number } {
  if (!input.allowOffers) return {};
  const min = input.minOfferGHS;
  const validMin = min !== undefined && Number.isFinite(min) && min > 0 && min < input.priceGHS ? round2(min) : undefined;
  return validMin !== undefined ? { allowOffers: true, minOfferGHS: validMin } : { allowOffers: true };
}

// Quick amounts for the offer box: 5%, 10% and 15% off the listed price, to the nearest whole
// cedi. They are only shortcuts; the buyer can type any amount. A minimum is never used here, so
// the chips can't give it away.
export function quickOfferAmounts(priceGHS: number): number[] {
  const amounts = [5, 10, 15].map((percent) => Math.round(priceGHS * (1 - percent / 100)));
  return [...new Set(amounts)].filter((a) => a >= 1 && a < priceGHS);
}

// "3h 20m" / "45m": how long until `expiresAt`, for the "they have until" lines.
export function timeLeftText(expiresAt: number, now: number): string {
  const minutes = Math.max(0, Math.ceil((expiresAt - now) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
