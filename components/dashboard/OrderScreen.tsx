"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useNow } from "@/lib/hooks/useNow";
import { DisputeCard, RefundCard } from "@/components/ops/DisputesBoard";
import { CashCard } from "@/components/ops/CashBoard";
import { OrderHelp } from "./OrderHelp";
import { formatMoney } from "@/lib/money";

const words = (s: string) => s.replaceAll("_", " ");
const when = (at: number) => new Date(at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-gl-border rounded-xl bg-[#FAF8F4] px-4 py-3 text-[13px] text-gl-text">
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

  const now = useNow();
  const releaseJob = useDeliveryStore((s) => s.releaseJob);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const voidGroup = useOrdersStore((s) => s.voidGroup);
  const [voidFor, setVoidFor] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!hydrated) return null;
  if (!order || !group) return <p className="mx-3 md:mx-5 text-[13px] text-gl-text">This order isn&apos;t saved in this browser.</p>;

  const mine = <T extends { orderGroupId: string }>(list: T[]) => list.filter((x) => x.orderGroupId === groupId);

  return (
    <div className={stacked ? "flex flex-col gap-3 flex-1" : "mx-3 md:mx-5 mb-4 grid gap-3"}>
      <header>
        <h2 className="text-[20px] font-semibold text-gl-text">
          Order #{group.id}
          <span className="ml-3 align-middle text-xs rounded-md px-2 py-1 bg-gl-amber-soft-bg text-gl-amber-soft-text">{words(group.status)}</span>
        </h2>
        <p className="text-xs text-gl-text-secondary mt-1">
          Seller: {group.sellerName} · Buyer area: {order.deliveryArea || "not saved"} · {order.buyerPhone ?? "no phone saved"}
        </p>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Delivery">
          {mine(deliveries).length === 0 && "No delivery requested yet."}
          {mine(deliveries).map((d) => (
            <div key={d.id}>{d.riderName ?? "No rider"} · {words(d.status)} · {d.pickupArea} to {d.dropoffArea}</div>
          ))}
        </Card>
        <Card title="Money">
          <div>Payment: {words(group.paymentMethod)}</div>
          <div>Items: GHS {formatMoney(group.items.reduce((n, i) => n + i.priceGHS * i.quantity, 0))}</div>
          {mine(refunds).length === 0 && <div>Refund: none</div>}
        </Card>
      </div>

      {/* The same cards as the Disputes and Cash pages, so staff decide without leaving the order. */}
      {mine(disputes).length + mine(refunds).length + mine(entries).length > 0 && (
        <div className="[&>div]:mx-0 md:[&>div]:mx-0">
          {mine(disputes).map((d) => <DisputeCard key={d.id} dispute={d} nowMs={now} />)}
          {mine(refunds).map((r) => <RefundCard key={r.id} refund={r} nowMs={now} />)}
          {mine(entries).map((e) => <CashCard key={e.id} entry={e} nowMs={now} />)}
        </div>
      )}

      <Card title="Items">
        {group.items.map((i) => (
          <div key={i.productId}>{i.quantity} × {i.itemName}, GHS {formatMoney(i.priceGHS * i.quantity)}</div>
        ))}
        {group.buyerNote && <div className="mt-1">Note: {group.buyerNote}</div>}
      </Card>

      <Card title="Timeline">
        {group.history.map((h, n) => (
          <div key={n}>{h.label} <span className="text-gl-text-secondary">· {h.timestamp}</span></div>
        ))}
        {mine(deliveries).flatMap((d) =>
          d.history.map((h, n) => (
            <div key={`${d.id}-${n}`}>Delivery {words(h.status)} <span className="text-gl-text-secondary">· {when(h.at)}</span></div>
          ))
        )}
      </Card>
      {group.voided && <p className="text-[13px] text-gl-text">Voided {when(group.voided.at)}: {group.voided.reason}</p>}
      <p className="text-xs text-gl-text-secondary">The delivery code is never shown to staff.</p>

      {/* Only before the rider has the parcel. Two taps, so one slip can't pull a job. */}
      {mine(deliveries)
        .filter((d) => d.riderId && ["scheduled", "heading_to_pickup", "at_pickup"].includes(d.status))
        .map((d) => (
          <button
            key={d.id}
            onClick={() => {
              if (reassigning !== d.id) return setReassigning(d.id);
              releaseJob(d.id, d.riderId!, "staff");
              setReassigning(null);
            }}
            className="min-h-11 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text"
          >
            {reassigning === d.id ? `Tap again to take this job from ${d.riderName}` : "Reassign to another rider"}
          </button>
        ))}

      <div className="mt-auto pt-3">
        <OrderHelp refId={groupId} label={`#${groupId}`} phone={order.buyerPhone} />
      </div>
      <div className="flex flex-wrap gap-2">
        {order.buyerPhone && <Link className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center" href={`tel:${order.buyerPhone}`}>Call buyer</Link>}
        <Link className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center" href="/grappdashboard/deliveries">Deliveries</Link>
        <Link className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center" href="/grappdashboard/disputes">Disputes</Link>
        <Link className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center" href="/grappdashboard/cash">Cash</Link>
        {group.status === "delivered" && !group.voided && (
          <button className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center" onClick={() => setVoidFor(groupId)}>Void (reason needed)</button>
        )}
      </div>
      {voidFor === groupId && !group.voided && (
        <div className="flex flex-wrap gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Reason for voiding"
            placeholder="Why is this order void?"
            className="flex-1 min-h-11 rounded-lg border border-gl-border bg-white px-3 text-[16px] text-gl-text"
          />
          <button
            className="min-h-11 px-4 rounded-lg border border-gl-border bg-white text-[13px] font-semibold text-gl-text flex flex-1 items-center justify-center"
            onClick={() => {
              const result = voidGroup(groupId, reason);
              setError(result === "ok" ? "" : words(result));
              if (result === "ok") setReason("");
            }}
          >
            Confirm void
          </button>
          {error && <p role="alert" className="w-full text-xs text-gl-red">Not voided: {error}</p>}
        </div>
      )}
    </div>
  );
}
