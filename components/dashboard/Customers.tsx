"use client";

import { useState } from "react";
import Link from "next/link";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { buildCustomers, orderHref } from "@/lib/dashboard/support";
import { LiveConnect } from "./LiveOrders";
import { searchLive, useLiveOrders, withoutSamples } from "@/lib/dashboard/liveOrders";
import { formatMoney } from "@/lib/money";

export function Customers() {
  const stored = useOrdersStore((s) => s.orders);
  const orders = withoutSamples(stored, useLiveOrders((s) => s.connected));
  const [query, setQuery] = useState("");
  const live = useLiveOrders((s) => s.orders);
  // One row per buyer phone among the database orders.
  const liveBuyers = [...new Map(searchLive(live, query).map((o) => [o.buyer_phone, o])).values()];
  const q = query.replace(/\D/g, "").replace(/^(233|0)/, "");
  const text = query.trim().toLowerCase();
  const list = buildCustomers(orders).filter(
    (c) => !text || c.name.toLowerCase().includes(text) || c.area.toLowerCase().includes(text) || (q.length > 0 && c.phone.replace(/\D/g, "").includes(q))
  );

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px]">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Find a customer"
        placeholder="Search by name, phone or area"
        className="w-full min-h-12 border border-gl-border rounded-xl px-4 text-[16px] bg-white text-gl-text"
      />
      <LiveConnect />
      {liveBuyers.map((b) => (
        <div key={b.buyer_phone} className="bg-white border border-gl-border rounded-xl px-4 py-2 text-gl-text">
          <div className="text-[14px] font-semibold">{b.buyer_name}</div>
          <div className="text-xs text-gl-text-secondary">
            Live · {b.buyer_phone} · {live.filter((o) => o.buyer_phone === b.buyer_phone).length} order(s)
          </div>
          <Link href={`tel:${b.buyer_phone}`} className="inline-flex items-center min-h-11 text-[13px] font-semibold text-gl-brand">Call customer</Link>
        </div>
      ))}
      {list.length === 0 && <p className="text-xs text-gl-text-secondary">No customers found.</p>}
      {list.map((c) => (
        <details key={c.key} className="bg-white border border-gl-border rounded-xl px-4 py-2">
          <summary className="min-h-11 cursor-pointer text-[14px] text-gl-text">
            <span className="font-semibold">{c.name || c.phone}</span>
            <span className="block text-xs text-gl-text-secondary">
              {c.phone || "Guest, no phone"} · {c.area || "Area not saved"} · {c.orders.length} {c.orders.length === 1 ? "order" : "orders"} · GHS {formatMoney(c.totalGHS)}
            </span>
          </summary>
          {c.phone && (
            <Link className="inline-flex items-center min-h-11 text-[13px] font-semibold text-gl-brand" href={`tel:${c.phone}`}>Call customer</Link>
          )}
          {c.orders.map(({ group }) => (
            <Link key={group.id} href={orderHref(group.id)} className="block min-h-11 py-2 border-t border-gl-border text-[13px] text-gl-text">
              #{group.id} · {group.sellerName} · {group.status.replaceAll("_", " ")}
            </Link>
          ))}
        </details>
      ))}
    </div>
  );
}
