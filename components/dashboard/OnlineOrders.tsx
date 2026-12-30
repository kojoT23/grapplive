"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";

interface Row {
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

const when = (at: string) => new Date(at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });
const field = "min-h-12 border border-gl-border rounded-xl px-4 text-[16px] bg-white text-gl-text";
const ERRORS: Record<string, string> = {
  off: "The database connection is off on this computer. Add the two settings to .env.local and restart.",
  denied: "That staff key is wrong.",
  database: "The database didn't answer. Check the terminal for the reason.",
};

export function OnlineOrders() {
  const [key, setKey] = useState("");
  const [orders, setOrders] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  async function load() {
    setError("");
    try {
      const res = await fetch("/staff/v1/orders", { headers: { "x-staff-key": key } });
      const body = await res.json();
      if (res.ok) setOrders(body.orders);
      else setError(ERRORS[body.error] ?? "Couldn't load orders.");
    } catch {
      setError("Couldn't load orders.");
    }
  }

  const q = query.trim().toLowerCase();
  const shown = (orders ?? []).filter((o) => `${o.id} ${o.name} ${o.buyer_name} ${o.buyer_phone}`.toLowerCase().includes(q));

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px]">
      <div className="flex gap-2">
        <input type="password" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Staff key" placeholder="Staff key" className={`${field} flex-1 min-w-0`} />
        <button onClick={load} className="min-h-12 px-4 rounded-xl bg-gl-brand text-white text-[14px] font-semibold">
          {orders ? "Refresh" : "Load orders"}
        </button>
      </div>
      {error && <p role="alert" className="text-[13px] text-gl-red">{error}</p>}
      {orders && (
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search online orders" placeholder="Search name, phone, item or order number" className={field} />
      )}
      {orders && shown.length === 0 && <p className="text-xs text-gl-text-secondary">No orders found.</p>}
      {shown.map((o) => (
        <details key={o.key} className="bg-white border border-gl-border rounded-xl px-4 py-2 text-gl-text">
          <summary className="min-h-11 cursor-pointer text-[14px]">
            <span className="font-semibold">{o.buyer_name} · {o.name}</span>
            <span className="block text-xs text-gl-text-secondary">{o.status} · GHS {formatMoney(Number(o.total_pesewas) / 100)} · {when(o.created_at)}</span>
          </summary>
          <div className="text-[13px] py-2">
            <div>Order #{o.id} · quantity {o.quantity}</div>
            <div>Buyer: {o.buyer_phone} · {o.address}</div>
            <div>Seller: {o.seller_phone}</div>
            <div className="text-xs text-gl-text-secondary mt-1">Placed {when(o.created_at)}</div>
            {o.events.map((e) => (
              <div key={e.status} className="text-xs text-gl-text-secondary">{e.status} {when(e.at)}</div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
