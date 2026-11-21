import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { useOrdersStore } from "@/lib/store/useOrdersStore";

// Reviews from real purchases (ROADMAP.md §16 phase 4). A review can only be
// written by the buyer of a DELIVERED order, for something that was in it, once
// per item; that is what makes "Verified Purchase" true. Like every record that
// touches money or reputation, a review is never edited or deleted here.

export type OrderReview = {
  id: string;
  productId: string;
  orderGroupId: string;
  sellerId: string;
  buyerPhone: string;
  authorName: string; // "Efua A." — never the full name or the phone number
  rating: 1 | 2 | 3 | 4 | 5;
  body: string; // may be empty: a rating alone is allowed
  createdAt: number;
};

export type AddReviewResult =
  | "ok"
  | "invalid"
  | "not_buyer"
  | "not_delivered"
  | "voided"
  | "not_in_order"
  | "already_reviewed"
  | "bad_rating";

export type NewReviewInput = {
  orderGroupId: string;
  productId: string;
  rating: number;
  body: string;
  buyerPhone: string;
};

export const REVIEW_MAX_LENGTH = 500;

// "Efua Asante" -> "Efua A."; one word stays as it is; nothing -> "Buyer".
export function shortAuthorName(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Buyer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function reviewsForProduct(reviews: OrderReview[], productId: string): OrderReview[] {
  return reviews.filter((r) => r.productId === productId).sort((a, b) => b.createdAt - a.createdAt);
}

export function reviewForItem(reviews: OrderReview[], orderGroupId: string, productId: string): OrderReview | undefined {
  return reviews.find((r) => r.orderGroupId === orderGroupId && r.productId === productId);
}

type ReviewsState = {
  reviews: OrderReview[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  addReview: (input: NewReviewInput) => AddReviewResult;
};

export const useReviewsStore = create<ReviewsState>()(
  persist(
    (set, get) => ({
      reviews: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      addReview: (input) => {
        const order = useOrdersStore.getState().orders.find((o) => o.groups.some((g) => g.id === input.orderGroupId));
        const group = order?.groups.find((g) => g.id === input.orderGroupId);
        if (!order || !group) return "invalid";
        if (order.buyerPhone && order.buyerPhone !== input.buyerPhone) return "not_buyer";
        if (group.status !== "delivered") return "not_delivered";
        if (group.voided) return "voided";
        if (!group.items.some((i) => i.productId === input.productId)) return "not_in_order";
        if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return "bad_rating";
        if (reviewForItem(get().reviews, input.orderGroupId, input.productId)) return "already_reviewed";

        const review: OrderReview = {
          id: `rv-${input.orderGroupId}-${input.productId}`,
          productId: input.productId,
          orderGroupId: input.orderGroupId,
          sellerId: group.sellerId,
          buyerPhone: input.buyerPhone,
          authorName: shortAuthorName(order.deliveryDetails?.name),
          rating: input.rating as OrderReview["rating"],
          body: input.body.trim().slice(0, REVIEW_MAX_LENGTH),
          createdAt: Date.now(),
        };
        set((state) => ({ reviews: [...state.reviews, review] }));
        return "ok";
      },
    }),
    {
      name: "grapplive-reviews",
      storage: safeJSONStorage,
      partialize: (state) => ({ reviews: state.reviews }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
