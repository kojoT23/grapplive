import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import {
  NOTE_MAX,
  counterProblem,
  expiryFor,
  offerProblem,
  round2,
  statusOf,
  type PriceOffer,
} from "@/lib/offers/rules";

// Price offers (ROADMAP.md §16 phase 7y). Every change goes through the rules in
// lib/offers/rules.ts and checks WHO is acting: only the offer's seller can accept, counter or
// decline, and only its buyer can accept a counter or withdraw. Saved in the browser like the
// other stores; a real backend would keep these on the server (the blueprint's price_offers).

export type OfferResult = { ok: true; offer: PriceOffer } | { ok: false; reason: string };

type OffersState = {
  offers: PriceOffer[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  makeOffer: (input: {
    product: Pick<CatalogProduct, "id" | "sellerId" | "allowOffers" | "priceGHS" | "minOfferGHS">;
    buyerPhone: string;
    amountGHS: number;
    note?: string;
    now?: number;
  }) => OfferResult;
  sellerAccept: (offerId: string, sellerId: string, now?: number) => OfferResult;
  sellerCounter: (offerId: string, sellerId: string, counterGHS: number, note?: string, now?: number) => OfferResult;
  sellerDecline: (offerId: string, sellerId: string, note?: string, now?: number) => OfferResult;
  buyerAcceptCounter: (offerId: string, buyerPhone: string, now?: number) => OfferResult;
  buyerWithdraw: (offerId: string, buyerPhone: string, now?: number) => OfferResult;
  markUsed: (offerId: string) => void;
};

const cleanNote = (note?: string) => {
  const t = note?.trim().slice(0, NOTE_MAX);
  return t ? t : undefined;
};

let counter = 0;
const newId = () => `offer-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export const useOffersStore = create<OffersState>()(
  persist(
    (set, get) => {
      // Applies a change to one offer when `allowed` says this actor may act on it right now.
      const change = (
        offerId: string,
        now: number,
        check: (o: PriceOffer) => string | null,
        apply: (o: PriceOffer) => PriceOffer,
      ): OfferResult => {
        const found = get().offers.find((o) => o.id === offerId);
        if (!found) return { ok: false, reason: "This offer no longer exists." };
        const problem = check(found);
        if (problem) return { ok: false, reason: problem };
        const next = apply(found);
        set((s) => ({ offers: s.offers.map((o) => (o.id === offerId ? next : o)) }));
        return { ok: true, offer: next };
      };
      const stillOpen = (o: PriceOffer, now: number) => (statusOf(o, now) === "expired" ? "This offer has expired." : null);

      return {
        offers: [],
        hasHydrated: false,
        setHasHydrated: (value) => set({ hasHydrated: value }),

        makeOffer: ({ product, buyerPhone, amountGHS, note, now = Date.now() }) => {
          if (!buyerPhone) return { ok: false, reason: "Sign in to make an offer." };
          const amount = round2(amountGHS);
          const problem = offerProblem({ product, amountGHS: amount, buyerPhone, productId: product.id, existing: get().offers, now });
          if (problem) return { ok: false, reason: problem };
          const offer: PriceOffer = {
            id: newId(),
            productId: product.id,
            sellerId: product.sellerId,
            buyerPhone,
            listPriceGHS: product.priceGHS,
            offeredGHS: amount,
            buyerNote: cleanNote(note),
            status: "pending",
            createdAt: now,
            updatedAt: now,
            expiresAt: expiryFor("pending", now),
          };
          set((s) => ({ offers: [...s.offers, offer] }));
          return { ok: true, offer };
        },

        sellerAccept: (offerId, sellerId, now = Date.now()) =>
          change(
            offerId,
            now,
            (o) => (o.sellerId !== sellerId ? "This isn't your offer." : o.status !== "pending" ? "This offer isn't waiting for you." : stillOpen(o, now)),
            (o) => ({ ...o, status: "accepted", agreedGHS: o.offeredGHS, updatedAt: now, expiresAt: expiryFor("accepted", now) }),
          ),

        sellerCounter: (offerId, sellerId, counterGHS, note, now = Date.now()) => {
          const amount = round2(counterGHS);
          return change(
            offerId,
            now,
            (o) =>
              o.sellerId !== sellerId ? "This isn't your offer." : o.status !== "pending" ? "This offer isn't waiting for you." : (stillOpen(o, now) ?? counterProblem(o, amount)),
            (o) => ({ ...o, status: "countered", counterGHS: amount, sellerNote: cleanNote(note), updatedAt: now, expiresAt: expiryFor("countered", now) }),
          );
        },

        sellerDecline: (offerId, sellerId, note, now = Date.now()) =>
          change(
            offerId,
            now,
            (o) => (o.sellerId !== sellerId ? "This isn't your offer." : o.status !== "pending" ? "This offer isn't waiting for you." : stillOpen(o, now)),
            (o) => ({ ...o, status: "declined", sellerNote: cleanNote(note), updatedAt: now }),
          ),

        buyerAcceptCounter: (offerId, buyerPhone, now = Date.now()) =>
          change(
            offerId,
            now,
            (o) => (o.buyerPhone !== buyerPhone ? "This isn't your offer." : o.status !== "countered" ? "There is no counter-offer to accept." : stillOpen(o, now)),
            (o) => ({ ...o, status: "accepted", agreedGHS: o.counterGHS, updatedAt: now, expiresAt: expiryFor("accepted", now) }),
          ),

        buyerWithdraw: (offerId, buyerPhone, now = Date.now()) =>
          change(
            offerId,
            now,
            (o) => (o.buyerPhone !== buyerPhone ? "This isn't your offer." : o.status !== "pending" && o.status !== "countered" ? "This offer can't be withdrawn now." : stillOpen(o, now)),
            (o) => ({ ...o, status: "withdrawn", updatedAt: now }),
          ),

        markUsed: (offerId) =>
          set((s) => ({
            offers: s.offers.map((o) => (o.id === offerId && o.status === "accepted" ? { ...o, status: "used", updatedAt: Date.now() } : o)),
          })),
      };
    },
    {
      name: "grapplive-offers",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
