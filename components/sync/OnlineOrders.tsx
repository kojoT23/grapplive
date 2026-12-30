"use client";

import { useEffect, useState } from "react";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { useSaleSyncStore } from "@/lib/sync/saleSync";
import { formatMoney } from "@/lib/money";
import { formatWhen } from "@/lib/utils/formatWhen";

type Order = { id: string; name: string; quantity: number; totalPesewas: number; status: string; buyerName: string; buyerPhone: string; address: string; createdAt: string };

export function OnlineOrders({ as }: { as: "seller" | "buyer" }) {
  const seller = useSaleSyncStore((s) => s.token);
  const buyer = useBuyerSession((s) => s.token);
  const token = as === "seller" ? seller : buyer;
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!token) return;
    const load = () =>
      fetch(`/api/orders?as=${as}`, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((b) => b && setOrders(b.orders))
        .catch(() => {});
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [as, token]);

  if (!token || !orders.length) return null;
  return (
    <div className="mx-3 md:mx-5 mb-3">
      <h2 className="text-xs font-semibold text-gl-text mb-1">{as === "seller" ? "New online orders (test)" : "Online orders (test)"}</h2>
      {orders.map((o) => (
        <div key={o.id} className="border border-gl-border rounded-lg p-3 mb-2 text-xs text-gl-text">
          <p className="font-semibold">{o.quantity} × {o.name}, GHS {formatMoney(o.totalPesewas / 100)} cash</p>
          {as === "seller" && <p>{o.buyerName}, +{o.buyerPhone}, {o.address}</p>}
          <p className="text-gl-text-secondary">{o.status === "placed" ? "Placed" : o.status}, {formatWhen(Date.parse(o.createdAt))}</p>
        </div>
      ))}
    </div>
  );
}
