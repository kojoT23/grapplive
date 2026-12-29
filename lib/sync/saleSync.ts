// Sends new sales to the server (ROADMAP.md phase 8-1). The sale is always saved
// on the phone first; this only copies it up, and a retry is harmless.
// Cancellations follow their sale (8-2). Corrections, stock and debts are not sent yet.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import type { SaleEntry } from "@/lib/sales/types";

type SyncStore = {
  token?: string;
  bookId?: string; // only this shop's sales ever go to this sign-in
  phone?: string;
  done: string[];
  refused: string[];
  voidsDone: string[];
  signIn: (phone: string, code: string, bookId: string) => Promise<boolean>;
};

export const useSaleSyncStore = create<SyncStore>()(
  persist(
    (set, get) => ({
      done: [],
      refused: [],
      voidsDone: [],
      signIn: async (phone, code, bookId) => {
        try {
          const res = await fetch("/api/auth/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone, code }),
          });
          if (!res.ok) return false;
          const { token } = await res.json();
          const same = get().phone === phone && get().bookId === bookId;
          set({ token, phone, bookId, ...(same ? {} : { done: [], refused: [], voidsDone: [] }) });
          return true;
        } catch {
          return false;
        }
      },
    }),
    { name: "grapplive-sale-sync", storage: safeJSONStorage },
  ),
);

export function unsent(entries: SaleEntry[], bookId: string, done: string[], refused: string[]): SaleEntry[] {
  const skip = new Set([...done, ...refused]);
  return entries.filter(
    (e) => e.sellerId === bookId && e.kind === "sale" && !e.replacesEntryId && !skip.has(e.id),
  );
}

// Cancelled sales whose sale is on the server but whose cancellation is not yet.
export function unsentVoids(entries: SaleEntry[], bookId: string, done: string[], voidsDone: string[]): SaleEntry[] {
  return entries.filter((e) => e.sellerId === bookId && !!e.voided && done.includes(e.id) && !voidsDone.includes(e.id));
}

let running = false;
export async function syncSales(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const { token, bookId, done, refused } = useSaleSyncStore.getState();
    if (!token || !bookId) return;
    // Oldest first, a few at a time, so a weak signal still makes progress.
    for (const e of unsent(useSalesBookStore.getState().entries, bookId, done, refused).reverse()) {
      const res = await fetch("/api/shop/sales", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: e.id, soldAt: e.soldAt, payment: e.payment, totalGHS: e.totalGHS, deliveryGHS: e.deliveryGHS, lines: e.lines }),
      });
      if (res.status === 401) {
        useSaleSyncStore.setState({ token: undefined });
        return;
      }
      if (res.status === 400) useSaleSyncStore.setState((s) => ({ refused: [...s.refused, e.id] }));
      else if (res.ok) useSaleSyncStore.setState((s) => ({ done: [...s.done, e.id] }));
      else return; // server trouble: try again later
    }
    const now = useSaleSyncStore.getState();
    for (const e of unsentVoids(useSalesBookStore.getState().entries, bookId, now.done, now.voidsDone)) {
      const res = await fetch("/api/shop/sales/void", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ saleId: e.id, at: e.voided!.at, reason: e.voided!.reason }),
      });
      if (res.status === 401) {
        useSaleSyncStore.setState({ token: undefined });
        return;
      }
      if (!res.ok) return; // try again later
      useSaleSyncStore.setState((s) => ({ voidsDone: [...s.voidsDone, e.id] }));
    }
  } catch {
    // no signal: try again later
  } finally {
    running = false;
  }
}
