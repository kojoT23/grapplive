// A shop's offer, and the messages that bring customers back and bring friends (7-B37).
import { formatMoney } from "@/lib/money";
import { dateKey, shortDate } from "./till";
import type { QuickItem } from "./types";

export const MAX_OFFER_ITEMS = 3;

export type ShopOffer = {
  headline: string;
  until?: string; // "YYYY-MM-DD", the last day
  phone?: string;
  landmark?: string;
  picks: { id: string; promoGHS?: number }[];
};

export const offerLive = (offer: ShopOffer | undefined, now: number): offer is ShopOffer =>
  !!offer && offer.picks.length > 0 && (!offer.until || offer.until >= dateKey(now));

// The picked items as they are today; archived ones drop out.
export function offerLines(offer: ShopOffer, items: QuickItem[], sellerId: string) {
  return offer.picks.flatMap(({ id, promoGHS }) => {
    const item = items.find((q) => q.id === id && q.sellerId === sellerId && !q.archived);
    if (!item) return [];
    const cheaper = promoGHS !== undefined && promoGHS < item.priceGHS;
    return [{ id, name: item.name, priceGHS: cheaper ? promoGHS : item.priceGHS, wasGHS: cheaper ? item.priceGHS : undefined }];
  });
}

const find = (offer: ShopOffer) => [offer.landmark && `Find us: ${offer.landmark}`, offer.phone && `Call: ${offer.phone}`].filter(Boolean) as string[];

export function offerText(shop: string, offer: ShopOffer, items: QuickItem[], sellerId: string): string {
  return [
    `${shop}${offer.headline ? `: ${offer.headline}` : ""}`,
    ...offerLines(offer, items, sellerId).map((l) => `${l.name}: GHS ${formatMoney(l.priceGHS)}${l.wasGHS ? ` (was GHS ${formatMoney(l.wasGHS)})` : ""}`),
    ...(offer.until ? [`Until ${shortDate(offer.until)}`] : []),
    ...find(offer),
  ].join("\n");
}

// For the customer to pass on. The friend says the name; the seller records it.
export function inviteText(shop: string, customer: string, offer: string | undefined, landmark?: string): string {
  return [
    offer ?? `I buy from ${shop}.${landmark ? ` Find them: ${landmark}.` : ""}`,
    "",
    `When you buy there, tell them ${customer} sent you.`,
  ].join("\n");
}
