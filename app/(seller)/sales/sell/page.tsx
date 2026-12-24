"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OperatorBar } from "@/components/sales/OperatorBar";
import { salesErrorText } from "@/components/sales/errors";
import { PlayNote } from "@/components/till/voice";
import { ReceiptButton, TillTabs, useTillShop } from "@/components/till/shared";
import { formatMoney, roundMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { creditOn, creditRoom, customerBalance, openDayOf } from "@/lib/sales/rules";
import { NOTES_GHS } from "@/lib/sales/till";

const step = "w-11 h-11 rounded-lg border border-gl-border-strong text-[18px] font-semibold text-gl-text active:bg-gl-bg-muted";
const field = "min-w-0 border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

export default function SellPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { shopName } = useTillShop();
  const { sellerId, isAttendant } = useShopOperator();
  const request = useSalesBookStore((s) => s.requests.find((r) => r.id === s.activeRequestId && r.sellerId === sellerId));
  const pickRequest = useSalesBookStore((s) => s.pickRequest);
  const { quickItems, entries, hasHydrated, startDay, recordSale, addQuickItem } = useSalesBookStore();
  // "Order again" hands its order over through the store, so it survives a reload with data off.
  const [draft] = useState(() => useSalesBookStore.getState().draft);
  const [order, setOrder] = useState<Record<string, number>>(() => draft?.order ?? {});
  const [buyer, setBuyer] = useState(draft?.customerId);
  const [askRef, setAskRef] = useState(false);
  const [ref, setRef] = useState("");
  useEffect(() => useSalesBookStore.getState().takeDraft(), []);
  const [given, setGiven] = useState<number | null>(null);
  const [savedId, setSavedId] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [owing, setOwing] = useState(false);
  const [debtor, setDebtor] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [charge, setCharge] = useState("");
  const sendNearby = useSalesBookStore((s) => s.sendNearby);
  const { customers, addCustomer } = useSalesBookStore();
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const creditChoice = useSalesBookStore((s) => s.creditBySeller);

  if (isChecking || !hasHydrated) return null;

  // Best sellers first, so the usual things need no scrolling.
  const sold = new Map<string, number>();
  for (const e of entries) if (!e.voided && e.kind === "sale") for (const l of e.lines) sold.set(l.itemKey, (sold.get(l.itemKey) ?? 0) + l.quantity);
  const items = quickItems
    .filter((q) => q.sellerId === sellerId && !q.archived)
    .sort((a, b) => (sold.get(`q:${b.id}`) ?? 0) - (sold.get(`q:${a.id}`) ?? 0) || a.name.localeCompare(b.name));
  const total = roundMoney(items.reduce((s, q) => s + (order[q.id] ?? 0) * q.priceGHS, 0));
  const saved = entries.find((e) => e.id === savedId);
  const credit = creditOn(sellerId, creditChoice, entries);
  // An attendant only sees the customers this order fits within the owner's limit.
  const canOwe = customers.filter(
    (c) => c.sellerId === sellerId && (!isAttendant || creditRoom(c, customerBalance(c.id, entries, cashNotes)) >= total)
  );

  const change = (id: string, by: number) => {
    setSavedId("");
    setSent("");
    setError("");
    setGiven(null);
    setOrder((o) => ({ ...o, [id]: Math.max(0, (o[id] ?? 0) + by) }));
  };

  const pay = (payment: "cash" | "momo" | "owing", customerId = buyer, momoRef?: string) => {
    // The first sale opens the day, with the cash counted at the last close.
    if (!openDayOf(useSalesBookStore.getState().days, sellerId)) {
      const started = startDay();
      if (!started.ok) return setError(salesErrorText[started.error]);
    }
    const lines = items.filter((q) => order[q.id]).map((q) => ({ itemKey: `q:${q.id}`, quantity: order[q.id] }));
    const result = recordSale({ lines, payment, source: "in_person", customerId, momoRef });
    if (!result.ok) return setError(salesErrorText[result.error]);
    setOrder({});
    setGiven(null);
    setSavedId(result.id);
    setOwing(false);
    setBuyer(undefined);
    setAskRef(false);
    setRef("");
  };

  const send = (customerId: string) => {
    const lines = items.filter((q) => order[q.id]).map((q) => ({ itemKey: `q:${q.id}`, quantity: order[q.id] }));
    const result = sendNearby({ customerId, lines, chargeGHS: Number(charge || 0), requestId: request?.id });
    if (!result.ok) return setError(salesErrorText[result.error]);
    setOrder({});
    setSending(false);
    setCharge("");
    const name = useSalesBookStore.getState().customers.find((c) => c.id === customerId)?.name;
    setSent(`Sent to ${name}, GHS ${formatMoney(roundMoney(total + Number(charge || 0)))}`);
  };

  const add = () => {
    const result = addQuickItem({ name, priceGHS: Number(price) });
    if (!result.ok) return setError(salesErrorText[result.error]);
    change(result.id, 1);
    setName("");
    setPrice("");
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <OperatorBar />
      {request && (
        <div className="bg-gl-amber-soft-bg rounded-lg px-3 py-2 mb-2 text-xs text-gl-text">
          {request.text && <p className="whitespace-pre-wrap">{request.text}</p>}
          <div className="flex justify-between">
            {request.hasAudio ? <PlayNote id={request.id} /> : <span />}
            <button onClick={() => pickRequest(undefined)} className="font-semibold text-gl-text-secondary py-1">Put aside</button>
          </div>
        </div>
      )}
      <div className="sticky top-0 bg-white py-2 flex items-baseline justify-between border-b border-gl-border">
        <span className="text-xs text-gl-text-secondary">Order total</span>
        <span className="text-[20px] font-semibold text-gl-text">GHS {formatMoney(total)}</span>
      </div>
      {draft && buyer && (
        <p className="text-xs text-gl-text mt-2">
          Order again for {customers.find((c) => c.id === buyer)?.name}, at today&apos;s prices. Check it before saving.
          {draft.missing && " Some things are no longer sold."}
        </p>
      )}
      {saved && (
        <div role="status" className="bg-gl-green-soft-bg rounded-lg px-3 py-2 my-2 flex items-center justify-between text-xs text-gl-text">
          Saved GHS {formatMoney(saved.totalGHS)}
          <ReceiptButton entry={saved} shop={shopName} />
        </div>
      )}
      {sent && (
        <div role="status" className="bg-gl-green-soft-bg rounded-lg px-3 py-2 my-2 flex justify-between gap-2 text-xs text-gl-text">
          {sent}
          <Link href="/sales/nearby" className="font-semibold text-gl-brand">To deliver</Link>
        </div>
      )}
      <ul>
        {items.map((q) => (
          <li key={q.id} className="flex items-center gap-2 py-1.5 border-b border-gl-border">
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold text-gl-text truncate">{q.name}</div>
              <div className="text-xs text-gl-text-secondary">GHS {formatMoney(q.priceGHS)}</div>
            </div>
            {!!order[q.id] && (
              <>
                <button className={step} onClick={() => change(q.id, -1)} aria-label={`One less ${q.name}`}>−</button>
                <span className="w-6 text-center text-[13px] font-semibold text-gl-text">{order[q.id]}</span>
              </>
            )}
            <button className={step} onClick={() => change(q.id, 1)} aria-label={`Add ${q.name}`}>+</button>
          </li>
        ))}
      </ul>
      {(items.length === 0 || isAttendant) && (
        <Link href="/sales/ready" className="block text-center text-xs font-semibold text-gl-brand py-3">Add items from the ready list</Link>
      )}
      {total > 0 && (
        <div className="my-3">
          <div className="text-xs text-gl-text-secondary mb-1">Cash given (optional)</div>
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            {NOTES_GHS.filter((n) => n >= total).map((n) => (
              <button key={n} onClick={() => setGiven(n)} className={`px-3 py-2 rounded-lg border text-xs font-semibold ${given === n ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"}`}>{n}</button>
            ))}
          </div>
          {given !== null && <p className="text-[15px] font-semibold text-gl-text mb-1.5">Change: GHS {formatMoney(roundMoney(given - total))}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => pay("cash")} className="bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold">Cash</button>
            <button onClick={() => setAskRef(!askRef)} className="border border-gl-brand text-gl-brand rounded-lg py-3 text-[13px] font-semibold">MoMo</button>
          </div>
          {askRef && (
            <div className="mt-2 space-y-1.5">
              <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference from the MoMo SMS" aria-label="MoMo reference" className={`w-full ${field}`} />
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => (ref.trim() ? pay("momo", buyer, ref) : setError(salesErrorText.bad_ref))} className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold">Save with reference</button>
                <button onClick={() => pay("momo")} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text">No SMS yet</button>
              </div>
            </div>
          )}
          {credit && (
            <button onClick={() => setOwing(!owing)} className="w-full text-xs font-semibold text-gl-text-secondary py-2.5">Owing (pays later)</button>
          )}
          {credit && owing && (
            <div className="flex flex-wrap gap-1.5">
              {canOwe.map((c) => (
                <button key={c.id} onClick={() => pay("owing", c.id)} className="border border-gl-border-strong rounded-lg px-3 py-2 text-xs font-semibold text-gl-text">{c.name}</button>
              ))}
              {isAttendant ? (
                canOwe.length === 0 && <p className="text-xs text-gl-text-secondary">No approved customer has room for this order. Ask the owner.</p>
              ) : (
                <>
                  <input value={debtor} onChange={(e) => setDebtor(e.target.value)} placeholder="New name" aria-label="New customer name" className={`flex-1 ${field}`} />
                  <button
                    onClick={() => {
                      const added = addCustomer({ name: debtor });
                      if (!added.ok) return setError(salesErrorText[added.error]);
                      setDebtor("");
                      pay("owing", added.id);
                    }}
                    className="bg-gl-brand text-white rounded-lg px-3 text-xs font-semibold"
                  >
                    Save as owing
                  </button>
                </>
              )}
            </div>
          )}
          <button onClick={() => setSending(!sending)} className="w-full border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text">Send to deliver (pay on arrival)</button>
          {sending && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <input value={charge} onChange={(e) => setCharge(e.target.value)} inputMode="decimal" placeholder="Delivery charge (empty = free)" aria-label="Delivery charge" className={`w-full ${field}`} />
              {customers.filter((c) => c.sellerId === sellerId).map((c) => (
                <button key={c.id} onClick={() => send(c.id)} className="border border-gl-border-strong rounded-lg px-3 py-2 text-xs font-semibold text-gl-text">{c.name}</button>
              ))}
              <input value={debtor} onChange={(e) => setDebtor(e.target.value)} placeholder="New name" aria-label="New nearby customer" className={`flex-1 ${field}`} />
              <button
                onClick={() => {
                  const added = addCustomer({ name: debtor });
                  if (!added.ok) return setError(salesErrorText[added.error]);
                  setDebtor("");
                  send(added.id);
                }}
                className="bg-gl-brand text-white rounded-lg px-3 text-xs font-semibold"
              >
                Save and send
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-gl-red my-2">{error}</p>}
      <div className="flex gap-2 my-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New item" aria-label="New item name" className={`flex-1 ${field}`} />
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price" aria-label="New item price" inputMode="decimal" className={`w-20 ${field}`} />
        <button onClick={add} className="border border-gl-border-strong rounded-lg px-3 text-xs font-semibold text-gl-text">Add item</button>
      </div>
      <Link href="/sales/close" className="block text-center text-xs font-semibold text-gl-text-secondary py-2">Close day</Link>
      <TillTabs active="/sales/sell" />
    </div>
  );
}
