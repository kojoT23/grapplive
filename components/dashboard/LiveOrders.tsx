"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLiveOrders, type LiveOrder } from "@/lib/dashboard/liveOrders";
import { OrderHelp } from "./OrderHelp";
import { formatMoney } from "@/lib/money";

const when = (at: string) => new Date(at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });
const box = "border border-gl-border rounded-xl bg-[#FAF8F4] px-4 py-3 text-[13px] text-gl-text";

// The key box, shown until connected. Once connected it refreshes every 30 seconds.
export function LiveConnect() {
  const { connected, error, load } = useLiveOrders();
  const [key, setKey] = useState("");
  useEffect(() => {
    load();
    const timer = setInterval(() => load(), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <>
      {!connected && (
        <div className="flex gap-2">
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Staff key" placeholder="Staff key for live orders" className="flex-1 min-w-0 min-h-11 border border-gl-border rounded-lg px-3 text-[16px] bg-white text-gl-text" />
          <button onClick={() => load(key)} className="min-h-11 px-4 rounded-lg bg-gl-brand text-white text-[13px] font-semibold">Connect</button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
    </>
  );
}

export function LiveOrderDetail({ order: o }: { order: LiveOrder }) {
  return (
    <div className="flex flex-col gap-3 flex-1">
      <header>
        <h2 className="text-[20px] font-semibold text-gl-text">
          Order #{o.id}
          <span className="ml-3 align-middle text-xs rounded-md px-2 py-1 bg-gl-amber-soft-bg text-gl-amber-soft-text">{o.status}</span>
        </h2>
        <p className="text-xs text-gl-text-secondary mt-1">Live from the database · seller {o.seller_phone}</p>
      </header>
      <div className={box}>
        <h3 className="font-semibold mb-1">Buyer</h3>
        <div>{o.buyer_name} · {o.buyer_phone}</div>
        <div>{o.address}</div>
      </div>
      <div className={box}>
        <h3 className="font-semibold mb-1">Money</h3>
        <div>{o.quantity} × {o.name}</div>
        <div>GHS {formatMoney(Number(o.total_pesewas) / 100)}, cash on delivery</div>
      </div>
      <div className={box}>
        <h3 className="font-semibold mb-1">Timeline</h3>
        <div>Placed · {when(o.created_at)}</div>
        {o.events.map((e) => (
          <div key={e.status}>{e.status} · {when(e.at)}</div>
        ))}
      </div>
      <div className="mt-auto pt-3 flex flex-col gap-2">
        <OrderHelp refId={o.key} label={`#${o.id}`} phone={o.buyer_phone} />
        <Link href={`tel:${o.buyer_phone}`} className="min-h-11 flex items-center justify-center rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text">
          Call buyer
        </Link>
      </div>
    </div>
  );
}

// The narrow-screen page for one live order.
export function LiveOrderPage({ orderKey }: { orderKey: string }) {
  const order = useLiveOrders((s) => s.orders.find((o) => o.key === orderKey));
  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-3 max-w-[760px]">
      <Link href="/grappdashboard" className="self-start min-h-11 flex items-center text-[14px] font-semibold text-gl-brand">
        ← Work queue
      </Link>
      <LiveConnect />
      {order ? <LiveOrderDetail order={order} /> : <p className="text-[13px] text-gl-text-secondary">Order not loaded yet.</p>}
    </div>
  );
}
