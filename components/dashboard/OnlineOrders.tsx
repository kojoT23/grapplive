"use client";

import Link from "next/link";
import { LiveConnect } from "./LiveOrders";
import { useLiveOrders } from "@/lib/dashboard/liveOrders";
import { formatMoney } from "@/lib/money";

export function OnlineOrders() {
  const orders = useLiveOrders((s) => s.orders);
  const connected = useLiveOrders((s) => s.connected);

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px]">
      <LiveConnect />
      {connected && orders.length === 0 && <p className="text-xs text-gl-text-secondary">No orders yet.</p>}
      {orders.map((o) => (
        <Link key={o.key} href={`/grappdashboard/live/${encodeURIComponent(o.key)}`} className="block bg-white border border-gl-border rounded-xl px-4 py-3 text-gl-text">
          <span className="block text-[14px] font-semibold">{o.buyer_name} · {o.name}</span>
          <span className="block text-xs text-gl-text-secondary">{o.status} · GHS {formatMoney(Number(o.total_pesewas) / 100)} · #{o.id}</span>
        </Link>
      ))}
    </div>
  );
}
