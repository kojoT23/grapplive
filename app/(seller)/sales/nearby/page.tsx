"use client";

import Link from "next/link";
import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { NewRequest, PlayNote } from "@/components/till/voice";
import { ReceiptButton, TillTabs, useTillShop } from "@/components/till/shared";
import { formatMoney, roundMoney } from "@/lib/money";
import { creditOn, creditRoom, customerBalance } from "@/lib/sales/rules";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";

export default function NearbyPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { shopName } = useTillShop();
  const { sellerId, isAttendant } = useShopOperator();
  const { nearbyOrders, customers, hasHydrated, deliverNearby, cancelNearby } = useSalesBookStore();
  const [error, setError] = useState("");
  const [byMessage, setByMessage] = useState(false);
  const [doneId, setDoneId] = useState("");
  const { entries, requests, cashNotes, creditBySeller } = useSalesBookStore();
  if (isChecking || !hasHydrated) return null;
  const done = entries.find((e) => e.id === doneId);
  const waiting = requests.some((r) => r.sellerId === sellerId && !r.closed);
  const credit = creditOn(sellerId, creditBySeller, entries);
  const out = nearbyOrders.filter((n) => n.sellerId === sellerId && n.status === "out");

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-2">To deliver</h1>
      {done && (
        <div role="status" className="bg-gl-green-soft-bg rounded-lg px-3 py-2 mb-2 flex items-center justify-between gap-2 text-xs text-gl-text">
          Saved GHS {formatMoney(done.totalGHS)}
          <ReceiptButton entry={done} shop={shopName} />
        </div>
      )}
      {byMessage || waiting ? (
        <NewRequest />
      ) : (
        <button onClick={() => setByMessage(true)} className="text-xs font-semibold text-gl-brand py-2 mb-1">Order came by message?</button>
      )}
      {error && <p role="alert" className="text-xs text-gl-red mb-2">{error}</p>}
      {out.length === 0 && (
        <p className="text-xs text-gl-text-secondary">
          Nothing on the way. <Link href="/sales/sell" className="font-semibold text-gl-brand">Start an order</Link> and tap Send to deliver.
        </p>
      )}
      <ul className="space-y-2">
        {out.map((n) => {
          const c = customers.find((x) => x.id === n.customerId);
          const total = roundMoney(n.lines.reduce((s, l) => s + l.quantity * l.unitPriceGHS, n.chargeGHS));
          const list = n.lines.map((l) => `${l.quantity} x ${l.name}`).join(", ");
          const message = `${shopName}: ${list}${n.chargeGHS ? `, delivery ${formatMoney(n.chargeGHS)}` : ""}. Total GHS ${formatMoney(total)}. It is on the way.`;
          const mayOwe = credit && (!isAttendant || (!!c && creditRoom(c, customerBalance(c.id, entries, cashNotes)) >= total));
          return (
            <li key={n.id} className="border border-gl-border rounded-lg p-3">
              <div className="flex justify-between text-[13px] font-semibold text-gl-text">
                <span>{c?.name}</span>
                <span>GHS {formatMoney(total)}</span>
              </div>
              <div className="text-xs text-gl-text-secondary">{[c?.phone, c?.landmark].filter(Boolean).join(" · ")}</div>
              <div className="text-xs text-gl-text my-1">{list}</div>
              {n.message && <p className="text-xs text-gl-text-secondary whitespace-pre-wrap mb-1">Asked: {n.message}</p>}
              {n.audioId && <PlayNote id={n.audioId} />}
              <div className="grid grid-cols-3 gap-1.5">
                {(["cash", "momo", "owing"] as const).filter((p) => p !== "owing" || mayOwe).map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      const r = deliverNearby(n.id, p);
                      setError(r.ok ? "" : salesErrorText[r.error]);
                      if (r.ok) setDoneId(useSalesBookStore.getState().nearbyOrders.find((x) => x.id === n.id)?.saleId ?? "");
                    }}
                    className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold"
                  >
                    {{ cash: "Paid cash", momo: "Paid MoMo", owing: "Owing" }[p]}
                  </button>
                ))}
              </div>
              {!mayOwe && <p className="text-xs text-gl-text-secondary mt-1">No credit on this order: collect payment.</p>}
              <div className="flex justify-between mt-1">
                <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener")} className="text-xs font-semibold text-gl-brand py-2">
                  Send total on WhatsApp
                </button>
                <button onClick={() => cancelNearby(n.id)} className="text-xs font-semibold text-gl-text-secondary py-2">Cancel order</button>
              </div>
            </li>
          );
        })}
      </ul>
      <TillTabs active="/dashboard" />
    </div>
  );
}
