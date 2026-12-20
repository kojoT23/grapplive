import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { MAX_CART_QTY, cleanQuantity } from "@/lib/validation/limits";

// Deliberately separate from useCartStore (marketplace). GrappStore is a
// different merchant relationship — buyer confirmed this should not mix
// with seller carts/checkout (AGENTS.md §40.5).
export type GrappStoreCartItem = {
  productId: string;
  quantity: number;
};

type GrappStoreCartState = {
  items: GrappStoreCartItem[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  addItem: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
};

// Same hasHydrated pattern as the other persisted stores — server has no
// localStorage, so items is unknowably empty until hydration completes.
export const useGrappStoreCartStore = create<GrappStoreCartState>()(
  persist(
    (set) => ({
      items: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      addItem: (productId, rawQuantity) =>
        set((state) => {
          const quantity = cleanQuantity(rawQuantity);
          if (quantity === null) return state;
          const existing = state.items.find((i) => i.productId === productId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === productId ? { ...i, quantity: Math.min(i.quantity + quantity, MAX_CART_QTY) } : i
              ),
            };
          }
          return { items: [...state.items, { productId, quantity }] };
        }),
      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      updateQuantity: (productId, rawQuantity) =>
        set((state) => {
          if (Number.isNaN(rawQuantity)) return state;
          const quantity = cleanQuantity(rawQuantity);
          return {
            items:
              quantity === null
                ? state.items.filter((i) => i.productId !== productId)
                : state.items.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
          };
        }),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "grapplelive-grappstore-cart",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
