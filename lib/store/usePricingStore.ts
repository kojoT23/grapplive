import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { isStaffSession } from "@/lib/store/useAppStore";
import {
  DEFAULT_PRICING,
  isValidPricingValue,
  sanitizePricing,
  type PricingField,
  type PricingSettings,
} from "@/lib/mock-data/pricing";

type PricingState = {
  pricing: PricingSettings;
  // When staff last changed anything (ms), so the settings screen can show it.
  updatedAt: number | null;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // Staff only. Rejects a value outside PRICING_LIMITS rather than clamping it,
  // so a typo is caught instead of silently saved as something else.
  setPricing: (field: PricingField, value: number) => "ok" | "invalid" | "forbidden";
  resetPricing: () => "ok" | "forbidden";
};

export const usePricingStore = create<PricingState>()(
  persist(
    (set) => ({
      pricing: DEFAULT_PRICING,
      updatedAt: null,
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      setPricing: (field, value) => {
        if (!isStaffSession()) return "forbidden";
        if (!isValidPricingValue(field, value)) return "invalid";
        set((s) => ({ pricing: { ...s.pricing, [field]: value }, updatedAt: Date.now() }));
        return "ok";
      },

      resetPricing: () => {
        if (!isStaffSession()) return "forbidden";
        set({ pricing: DEFAULT_PRICING, updatedAt: Date.now() });
        return "ok";
      },
    }),
    {
      name: "grapplive-pricing",
      storage: safeJSONStorage,
      partialize: (s) => ({ pricing: s.pricing, updatedAt: s.updatedAt }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as { pricing?: unknown; updatedAt?: number | null };
        return { ...current, pricing: sanitizePricing(p.pricing), updatedAt: p.updatedAt ?? null };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    }
  )
);

// For code outside React (order placement, fee maths).
export function currentPricing(): PricingSettings {
  return usePricingStore.getState().pricing;
}
