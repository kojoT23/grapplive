import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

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
      addItem: (productId, quantity) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === productId);
          // A line bought at an agreed price stays one item; adding the product again changes nothing.
          if (existing?.offerId) return state;
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i
              ),
            };
          }
          return { items: [...state.items, { productId, quantity }] };
        }),
      // Puts the product in the cart at its agreed price, replacing a normal line for it.
      addOfferItem: (productId, offerId) =>
        set((state) => ({
          items: [...state.items.filter((i) => i.productId !== productId), { productId, quantity: 1, offerId }],
        })),
      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      updateQuantity: (productId, quantity) =>
        set((state) => ({
          items: quantity <= 0
            ? state.items.filter((i) => i.productId !== productId)
            : state.items.map((i) => (i.productId === productId && !i.offerId ? { ...i, quantity } : i)),
        })),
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
