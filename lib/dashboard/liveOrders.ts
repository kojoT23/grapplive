// Orders from the shared database, held in memory for the dashboard. The staff key stays in this tab only.
import { create } from "zustand";
import { initialOrders, type Order } from "@/lib/mock-data/orders";

const SAMPLE = new Set(initialOrders.map((o) => o.id));

// With the database connected, the app's built-in sample orders are left out. Orders made in this browser stay.
export function withoutSamples(orders: Order[], connected: boolean): Order[] {
  return connected ? orders.filter((o) => !SAMPLE.has(o.id)) : orders;
}

export interface LiveOrder {
  key: string;
  id: string;
  name: string;
  quantity: number;
  total_pesewas: string;
  buyer_name: string;
  buyer_phone: string;
  address: string;
  status: string;
  created_at: string;
  seller_phone: string;
  events: { status: string; at: string }[];
}

const STORE = "grappdash_staff_key";
const ERRORS: Record<string, string> = {
  off: "The database connection is off on this computer.",
  denied: "That staff key is wrong.",
  database: "The database didn't answer. Check the terminal for the reason.",
};
// How long an open order may sit before it needs a person. Starting values, to be tuned.
const LIMIT_HOURS: Record<string, [number, string]> = {
  placed: [2, "Seller hasn't accepted"],
  accepted: [24, "Accepted but not sent"],
  sent: [48, "Sent but not delivered"],
};

export function liveProblem(o: LiveOrder, now: number): string | null {
  const rule = LIMIT_HOURS[o.status];
  if (!rule) return null;
  const since = Date.parse(o.events.at(-1)?.at ?? o.created_at);
  return now - since > rule[0] * 3_600_000 ? rule[1] : null;
}

export function searchLive(orders: LiveOrder[], query: string): LiveOrder[] {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "").replace(/^(233|0)/, "");
  return orders.filter(
    (o) =>
      `${o.id} ${o.name} ${o.buyer_name} ${o.address}`.toLowerCase().includes(q) ||
      (digits.length >= 4 && o.buyer_phone.replace(/\D/g, "").includes(digits))
  );
}

interface State {
  orders: LiveOrder[];
  connected: boolean;
  error: string;
  load: (key?: string) => Promise<void>;
  clear: () => void;
}

const saved = () => (typeof sessionStorage === "undefined" ? "" : (sessionStorage.getItem(STORE) ?? ""));

export const useLiveOrders = create<State>((set) => ({
  orders: [],
  connected: false,
  error: "",
  load: async (typed) => {
    const key = typed ?? saved();
    if (!key) return;
    try {
      const res = await fetch("/staff/v1/orders", { headers: { "x-staff-key": key } });
      const body = await res.json();
      if (!res.ok) {
        set({ error: ERRORS[body.error] ?? "Couldn't load orders.", connected: false, orders: [] });
        return;
      }
      sessionStorage.setItem(STORE, key);
      set({ orders: body.orders, connected: true, error: "" });
    } catch {
      set({ error: "Couldn't refresh orders. What you see may be out of date." });
    }
  },
  clear: () => {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(STORE);
    set({ orders: [], connected: false, error: "" });
  },
}));
