"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { formatMoney } from "@/lib/money";

const words = (s: string) => s.replaceAll("_", " ");
const when = (at: number) => new Date(at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-gl-border rounded-lg px-3 py-3 text-[13px] text-gl-text">
      <h2 className="font-semibold mb-1">{title}</h2>
      {children}
    </section>
  );
}

// Everything about one seller's part of an order, read only. Delivery codes are never shown to staff.
export function OrderScreen({ groupId, stacked = false }: { groupId: string; stacked?: boolean }) {
  const hydrated = useOrdersStore((s) => s.hasHydrated);
  const order = useOrdersStore((s) => s.orders.find((o) => o.groups.some((g) => g.id === groupId)));
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const entries = useCashLedgerStore((s) => s.entries);
  const disputes = useDisputesStore((s) => s.disputes);
  const refunds = useRefundsStore((s) => s.refunds);
  const group = order?.groups.find((g) => g.id === groupId);

  if (!hydrated) return null;
  if (!order || !group) return <p className="mx-3 md:mx-5 text-[13px] text-gl-text">This order isn&apos;t saved in this browser.</p>;

  const mine = <T extends { orderGroupId: string }>(list: T[]) => list.filter((x) => x.orderGroupId === groupId);

  return (
    <div className={stacked ? "grid gap-2" : "mx-3 md:mx-5 mb-4 grid gap-2 md:grid-cols-2 items-start"}>
      <Card title={`${group.sellerName} · ${words(group.status)}`}>
        {group.items.map((i) => (
          <div key={i.productId}>{i.quantity} × {i.itemName}, GHS {formatMoney(i.priceGHS * i.quantity)}</div>
        ))}
        <div className="text-gl-text-secondary mt-1">
          {words(group.paymentMethod)}
          {group.deliveryFeeChargedGHS !== undefined && ` · delivery charged GHS ${formatMoney(group.deliveryFeeChargedGHS)}`}
        </div>
        {group.voided && <div className="mt-1">Voided {when(group.voided.at)}: {group.voided.reason}</div>}
      </Card>

      <Card title="Buyer">
        {order.buyerPhone ? <Link className="underline" href={`tel:${order.buyerPhone}`}>{order.buyerPhone}</Link> : "No phone saved"}
        <div className="text-gl-text-secondary">{order.deliveryArea}</div>
        {group.buyerNote && <div>Note: {group.buyerNote}</div>}
      </Card>

      <Card title="Delivery">
        {mine(deliveries).length === 0 && "No delivery requested yet."}
        {mine(deliveries).map((d) => (
          <div key={d.id} className="mb-2">
            <div>{d.riderName ?? "No rider"} · {words(d.status)} · {d.pickupArea} to {d.dropoffArea}</div>
            {d.history.map((h, n) => (
              <div key={n} className="text-xs text-gl-text-secondary">{when(h.at)} · {words(h.status)}</div>
            ))}
          </div>
        ))}
      </Card>

      <Card title="Disputes, refunds and cash">
        {mine(disputes).map((d) => (
          <div key={d.id}>Dispute {d.status}: {words(d.reason)}{d.details ? `. ${d.details}` : ""}</div>
        ))}
        {mine(refunds).map((r) => (
          <div key={r.id}>Refund {r.status}: GHS {formatMoney(r.amountGHS)}, owed by {r.owner}</div>
        ))}
        {mine(entries).map((e) => (
          <div key={e.id}>Cash {words(e.status)}: GHS {formatMoney(e.amountGHS)}, {e.riderName}</div>
        ))}
        {mine(disputes).length + mine(refunds).length + mine(entries).length === 0 && "Nothing recorded."}
        <div className="mt-2 flex gap-4">
          <Link className="underline" href="/grappdashboard/disputes">Act on disputes</Link>
          <Link className="underline" href="/grappdashboard/cash">Act on cash</Link>
        </div>
      </Card>
    </div>
  );
}
