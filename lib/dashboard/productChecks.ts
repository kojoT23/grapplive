// Staff decisions on sellers' listings. Saved in this browser until there is a backend.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

export interface ProductDecision {
  status: "approved" | "flagged";
  note: string;
  decidedAt: number;
  listing: string; // what was looked at; an edited listing goes back to pending
}

// A starting list for staff to look twice at. It is a prompt, not a ruling.
const RESTRICTED = /\b(gun|pistol|ammunition|tramadol|codeine|cannabis|weed|fireworks?|ivory)\b/i;
export const restrictedWord = (name: string): string | null => name.match(RESTRICTED)?.[0] ?? null;

export const listingOf = (p: { name: string; priceGHS: number }) => `${p.name}|${p.priceGHS}`;

interface State {
  decisions: Record<string, ProductDecision>;
  decide: (id: string, listing: string, status: ProductDecision["status"], note?: string) => boolean;
}

export const useProductChecks = create<State>()(
  persist(
    (set) => ({
      decisions: {},
      // Flagging needs a reason.
      decide: (id, listing, status, note = "") => {
        if (status === "flagged" && !note.trim()) return false;
        set((s) => ({ decisions: { ...s.decisions, [id]: { status, note: note.trim(), decidedAt: Date.now(), listing } } }));
        return true;
      },
    }),
    { name: "grappdash-product-checks", storage: safeJSONStorage }
  )
);
