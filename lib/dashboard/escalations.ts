// Problems a staff member has passed to the lead. Saved in this browser until there is a backend.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

export interface Escalation {
  ref: string; // an order group id, or a live order's key
  label: string;
  reason: string;
  at: number;
}

interface State {
  list: Escalation[];
  escalate: (ref: string, label: string, reason: string) => boolean;
  resolve: (ref: string) => void;
}

export const useEscalations = create<State>()(
  persist(
    (set, get) => ({
      list: [],
      escalate: (ref, label, reason) => {
        const text = reason.trim();
        if (!text || get().list.some((e) => e.ref === ref)) return false;
        set({ list: [...get().list, { ref, label, reason: text, at: Date.now() }] });
        return true;
      },
      resolve: (ref) => set({ list: get().list.filter((e) => e.ref !== ref) }),
    }),
    { name: "grappdash-escalations", storage: safeJSONStorage }
  )
);
