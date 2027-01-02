"use client";

import { useEffect, useState } from "react";
import { useOrderAlerts } from "@/lib/sync/orderAlerts";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { useSaleSyncStore } from "@/lib/sync/saleSync";
import { nextSteps, type Status } from "@/lib/server/orderSteps";
import { formatMoney } from "@/lib/money";
import { formatWhen } from "@/lib/utils/formatWhen";

type Order = { id: string; buyerId: string; name: string; quantity: number; totalPesewas: number; status: string; buyerName: string; buyerPhone: string; address: string; createdAt: string; byStaff: boolean };

export function OnlineOrders({ as }: { as: "seller" | "buyer" }) {
  const seller = useSaleSyncStore((s) => s.token);
  const buyer = useBuyerSession((s) => s.token);
  const token = as === "seller" ? seller : buyer;
  const [orders, setOrders] = useState<Order[]>([]);
  const [changes, setChanges] = useState(0);
  const [sure, setSure] = useState<string>(); // the order whose Cancel was tapped once
  const [message, setMessage] = useState("");

  const move = async (o: Order, status: Status) => {
    if (status === "cancelled" && sure !== o.id) return setSure(o.id);
    setSure(undefined);
    try {
      const res = await fetch("/api/orders/status", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: o.id, buyerId: o.buyerId, status }),
      });
      if (res.ok) useOrderAlerts.getState().mine(as, o, status);
      setMessage(res.ok ? "" : (await res.json()).error);
    } catch {
      setMessage("Not saved. Check your signal.");
    }
    setChanges((n) => n + 1);
  };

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
  }, [as, token, changes]);

  if (!token || !orders.length) return null;
  return (
    <div className="mx-3 md:mx-5 mb-3">
      <h2 className="text-xs font-semibold text-gl-text mb-1">Online orders (test)</h2>
      {message && <p role="status" className="text-xs font-semibold text-gl-text mb-1">{message}</p>}
      {orders.map((o) => (
        <div key={o.id} className="border border-gl-border rounded-lg p-3 mb-2 text-xs text-gl-text">
          <p className="font-semibold">{o.quantity} × {o.name}, GHS {formatMoney(o.totalPesewas / 100)} cash</p>
          {as === "seller" && <p>{o.buyerName}, +{o.buyerPhone}, {o.address}</p>}
          <p className="text-gl-text-secondary">{o.status === "placed" ? "Placed" : o.status}, {formatWhen(Date.parse(o.createdAt))}</p>
          {o.byStaff && <p className="font-semibold">Changed by customer service</p>}
          <div className="flex gap-2">
            {nextSteps(as, o.status as Status).map((s) => (
              <button key={s} onClick={() => move(o, s)} className="flex-1 border border-gl-border-strong rounded-lg py-2.5 mt-2 font-semibold">
                {s === "cancelled" ? (sure === o.id ? "Tap again to cancel" : "Cancel order") : s === "accepted" ? "Accept" : s === "sent" ? "Mark as sent" : as === "buyer" ? "I received it" : "Delivered and paid"}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
