// Other sellers' items waiting to be ordered together (ROADMAP.md phase 8-22).
// Kept apart from the older cart, whose checkout never reaches the server.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

type Bag = { items: Record<string, number>; set: (listingId: string, quantity: number) => void; clear: () => void };

export const useOnlineBag = create<Bag>()(
  persist(
    (set) => ({
      items: {},
      set: (listingId, quantity) =>
        set((s) => {
          const items = { ...s.items };
          if (quantity < 1) delete items[listingId];
          else if (listingId in items || Object.keys(items).length < 20) items[listingId] = Math.min(Math.floor(quantity), 100);
          return { items };
        }),
      clear: () => set({ items: {} }),
    }),
    { name: "grapplive-online-bag", storage: safeJSONStorage },
  ),
);
