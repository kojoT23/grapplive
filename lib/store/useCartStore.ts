import { isRemoteId } from "@/lib/sync/listings";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { MAX_CART_QTY, cleanQuantity } from "@/lib/validation/limits";

export type CartItem = {
  productId: string;
  quantity: number;
  // Set when the line is bought at a price the seller agreed to (phase 7y). The price itself is
  // never kept here: it is looked up from the offer when the line is shown and charged, so an
  // edited cart can't invent a price. An agreed price covers ONE item, so the line stays at 1.
  offerId?: string;
};

type CartState = {
  items: CartItem[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  addItem: (productId: string, quantity: number) => void;
  addOfferItem: (productId: string, offerId: string) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
};

// Same hasHydrated pattern as useAppStore/useWishlistStore/useFollowingStore
// — server has no localStorage, so items is unknowably empty until
// hydration completes. Cart badge counts and cart-page totals should check
// hasHydrated before trusting items, same as ProductCard now does for
// wishlist state.
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      addItem: (productId, rawQuantity) =>
        set((state) => {
          // Only a whole number of items, 1 to MAX_CART_QTY (lib/validation/limits.ts).
          const quantity = cleanQuantity(rawQuantity);
          if (quantity === null || isRemoteId(productId)) return state; // other phones' listings: no orders yet
          const existing = state.items.find((i) => i.productId === productId);
          // A line bought at an agreed price stays one item; adding the product again changes nothing.
          if (existing?.offerId) return state;
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === productId ? { ...i, quantity: Math.min(i.quantity + quantity, MAX_CART_QTY) } : i
              ),
            };
          }
          return { items: [...state.items, { productId, quantity }] };
        }),
      // Puts the product in the cart at its agreed price, replacing a normal line for it.
      addOfferItem: (productId, offerId) =>
        set((state) =>
          isRemoteId(productId) ? state : { items: [...state.items.filter((i) => i.productId !== productId), { productId, quantity: 1, offerId }] }
        ),
      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      updateQuantity: (productId, rawQuantity) =>
        set((state) => {
          if (Number.isNaN(rawQuantity)) return state; // not a number: leave the line as it is
          const quantity = cleanQuantity(rawQuantity);
          return {
            items:
              quantity === null
                ? state.items.filter((i) => i.productId !== productId) // 0 or less removes the line
                : state.items.map((i) => (i.productId === productId && !i.offerId ? { ...i, quantity } : i)),
          };
        }),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "grapplelive-cart",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
