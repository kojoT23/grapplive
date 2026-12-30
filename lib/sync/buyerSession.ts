// The buyer's sign-in, kept apart from the seller's (ROADMAP.md phase 8-9).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

type BuyerSession = { token?: string; signIn: (phone: string, code: string) => Promise<boolean> };

export const useBuyerSession = create<BuyerSession>()(
  persist(
    (set) => ({
      signIn: async (phone, code) => {
        try {
          const res = await fetch("/api/auth/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, code }) });
          if (!res.ok) return false;
          set({ token: (await res.json()).token });
          return true;
        } catch {
          return false;
        }
      },
    }),
    { name: "grapplive-buyer-session", storage: safeJSONStorage },
  ),
);
