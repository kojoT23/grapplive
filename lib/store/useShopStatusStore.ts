import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { holidayProblem, type Holiday } from "@/lib/seller/storeTools";

// Which shops are on holiday (ROADMAP.md §16 phase 5c). A shop on holiday can
// still be browsed, but buyers can't order from it; orders already placed carry
// on as normal. The seller takes the break and ends it themselves.

export type StartHolidayResult = "ok" | "invalid_date";

type ShopStatusState = {
  holidayBySeller: Record<string, Holiday>;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // `returnOn` is "YYYY-MM-DD", or "" for "back when I'm back".
  startHoliday: (sellerId: string, returnOn: string) => StartHolidayResult;
  endHoliday: (sellerId: string) => void;
};

export const useShopStatusStore = create<ShopStatusState>()(
  persist(
    (set) => ({
      holidayBySeller: {},
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      startHoliday: (sellerId, returnOn) => {
        if (holidayProblem(returnOn, Date.now())) return "invalid_date";
        set((state) => ({
          holidayBySeller: { ...state.holidayBySeller, [sellerId]: { since: Date.now(), returnOn: returnOn || null } },
        }));
        return "ok";
      },

      endHoliday: (sellerId) =>
        set((state) => {
          const { [sellerId]: ended, ...rest } = state.holidayBySeller;
          void ended;
          return { holidayBySeller: rest };
        }),
    }),
    {
      name: "grapplive-shop-status",
      storage: safeJSONStorage,
      partialize: (state) => ({ holidayBySeller: state.holidayBySeller }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Is this shop on holiday right now? A holiday with a return date ends on that day
// by itself (the seller doesn't have to come back and switch it off).
export function holidayNow(holidays: Record<string, Holiday>, sellerId: string, now: number): Holiday | undefined {
  const h = holidays[sellerId];
  if (!h) return undefined;
  if (h.returnOn) {
    const back = new Date(`${h.returnOn}T00:00:00`).getTime();
    if (!Number.isNaN(back) && back <= now) return undefined;
  }
  return h;
}
