"use client";

import { useState } from "react";
import Link from "next/link";
import { useNow } from "@/lib/hooks/useNow";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { buildQueue, orderHref, searchOrders } from "@/lib/dashboard/support";

const row = "block border border-gl-border rounded-lg px-3 py-2 min-h-11 active:bg-gl-bg-muted";

function waited(since: number, now: number): string {
  const min = Math.max(0, Math.floor((now - since) / 60000));
  if (min < 60) return `${min} min`;
  return min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
}

export function SupportDesk() {
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const entries = useCashLedgerStore((s) => s.entries);
  const disputes = useDisputesStore((s) => s.disputes);
  const refunds = useRefundsStore((s) => s.refunds);
  const orders = useOrdersStore((s) => s.orders);
  const now = useNow();
  const [query, setQuery] = useState("");
  const queue = buildQueue({ deliveries, entries, disputes, refunds }, now);
  const searching = query.trim().length >= 2;
  // With nothing typed, show the newest orders so a new one is visible straight away.
  const hits = searching ? searchOrders(orders, query) : orders.slice(0, 5).flatMap((order) => order.groups.map((group) => ({ order, group })));

  return (
    <div className="mx-3 md:mx-5 mb-4 flex flex-col gap-2">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Find a customer or order"
        placeholder="Find by phone, name, order number, seller or item"
        className="w-full min-h-11 border border-gl-border-strong rounded-lg px-3 text-[16px] bg-transparent text-gl-text"
      />
      {!searching && hits.length > 0 && <h2 className="text-[13px] font-semibold text-gl-text">Latest orders</h2>}
      {hits.map(({ order, group }) => (
        <Link key={group.id} href={orderHref(group.id)} className={row}>
          <div className="text-[13px] font-semibold text-gl-text">{group.sellerName} · {group.items.map((i) => i.itemName).join(", ")}</div>
          <div className="text-xs text-gl-text-secondary">{order.buyerPhone ?? "No phone"} · {group.status.replaceAll("_", " ")} · {group.id}</div>
        </Link>
      ))}
      {searching && hits.length === 0 && <p className="text-xs text-gl-text-secondary">No order matches.</p>}

      <h2 className="mt-2 text-[13px] font-semibold text-gl-text">Problems, longest waiting first</h2>
      {queue.length === 0 && <p className="text-xs text-gl-text-secondary">No problems right now.</p>}
      {queue.map((i) => (
        <Link key={i.key} href={orderHref(i.groupId)} className={row}>
          <div className="flex justify-between text-xs text-gl-text-secondary">
            <span>{i.kind} · {i.who}</span>
            <span>{waited(i.since, now)}</span>
          </div>
          <div className="text-[13px] text-gl-text">{i.reason}</div>
        </Link>
      ))}
    </div>
  );
}
