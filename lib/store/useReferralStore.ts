import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { normalizeRef, REFERRAL_WINDOW_MS, type ReferralSource } from "@/lib/seller/referral";

// On the BUYER's device: the last platform they reached each shop from (ROADMAP.md §16
// phase 6b). When they order from that shop within 7 days, the order carries the tag
// (useOrdersStore.placeOrder), and the seller sees orders by source. A visit without a
// tag never erases an earlier one; a newer tagged visit replaces it (last touch wins).
// This is only ever a hint for the seller's numbers, never part of a money record.

type Touch = { ref: ReferralSource; at: number };

type ReferralState = {
  touches: Record<string, Touch>; // by seller id
  noteReferral: (sellerId: string, rawRef: string | null | undefined) => void;
};

export const useReferralStore = create<ReferralState>()(
  persist(
    (set) => ({
      touches: {},
      noteReferral: (sellerId, rawRef) => {
        const ref = normalizeRef(rawRef);
        if (!ref || !sellerId) return;
        set((s) => ({ touches: { ...s.touches, [sellerId]: { ref, at: Date.now() } } }));
      },
    }),
    { name: "grapplive-referrals", storage: safeJSONStorage }
  )
);

// The platform a buyer last reached this shop from, if it was recent enough to count.
export function referralFor(sellerId: string, now: number = Date.now()): ReferralSource | undefined {
  const touch = useReferralStore.getState().touches[sellerId];
  return touch && now - touch.at < REFERRAL_WINDOW_MS ? touch.ref : undefined;
}
