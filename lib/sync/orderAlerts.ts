// What changed in my orders since I last looked (ROADMAP.md phase 8-23).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

export type Side = "seller" | "buyer";
export type Seen = Record<string, string>; // "side:buyerId:orderId" -> status
export type AlertOrder = { id: string; buyerId: string; name: string; status: string; byStaff?: boolean };
export type Alert = { key: string; side: Side; text: string };

const keyOf = (side: Side, o: { buyerId: string; id: string }) => `${side}:${o.buyerId}:${o.id}`;

export function orderAlerts(side: Side, orders: AlertOrder[], seen: Seen | undefined): { alerts: Alert[]; seen: Seen } {
  const next: Seen = { ...seen };
  const alerts: Alert[] = [];
  for (const o of orders) {
    const key = keyOf(side, o);
    const mark = `${o.status}${o.byStaff ? " staff" : ""}`;
    const before = next[key];
    next[key] = mark;
    // The first look only remembers: nothing is news yet.
    if (!seen || before === mark) continue;
    const news =
      side === "seller"
        ? before === undefined
          ? `New order: ${o.name}`
          : o.status === "cancelled" || o.status === "delivered" || o.byStaff
            ? `Order for ${o.name} is ${o.status}`
            : ""
        : before === undefined
          ? ""
          : `Your order of ${o.name} is ${o.status}`;
    if (news) alerts.push({ key, side, text: o.byStaff ? `${news} (changed by customer service)` : news });
  }
  return { alerts, seen: next };
}

type Store = {
  phone?: string;
  seen: Partial<Record<Side, Seen>>;
  alerts: Alert[];
  take: (phone: string, side: Side, orders: AlertOrder[]) => void;
  // My own tap is not news to me.
  mine: (side: Side, o: { buyerId: string; id: string }, status: string) => void;
  dismiss: () => void;
};

export const useOrderAlerts = create<Store>()(
  persist(
    (set) => ({
      seen: {},
      alerts: [],
      take: (phone, side, orders) =>
        set((s) => {
          const same = s.phone === phone;
          const seen = same ? s.seen : {};
          const r = orderAlerts(side, orders, seen[side]);
          const old = (same ? s.alerts : []).filter((a) => !r.alerts.some((n) => n.key === a.key));
          return { phone, seen: { ...seen, [side]: r.seen }, alerts: [...r.alerts, ...old].slice(0, 5) };
        }),
      mine: (side, o, status) => set((s) => ({ seen: { ...s.seen, [side]: { ...s.seen[side], [keyOf(side, o)]: status } } })),
      dismiss: () => set({ alerts: [] }),
    }),
    { name: "grapplive-order-alerts", storage: safeJSONStorage },
  ),
);
