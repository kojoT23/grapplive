"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { TillTabs } from "@/components/till/shared";
import { formatMoney } from "@/lib/money";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { openDayOf } from "@/lib/sales/rules";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

export default function MoneyOutPage() {
  const { isChecking } = useRequireAuth("sell");
  const { sellerId } = useShopOperator();
  const { cashNotes, days, hasHydrated, addCashNote, voidCashNote } = useSalesBookStore();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  if (isChecking || !hasHydrated) return null;

  const day = openDayOf(days, sellerId);
  // Everything that moved without a sale in the open day, so a mistake can be struck out.
  const notes = cashNotes.filter((n) => day && n.dayId === day.id);

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-2">Money out of the till</h1>
      <p className="text-xs text-gl-text-secondary mb-2">Buying stock? Use Restock on My items instead, so profit is right.</p>
      <div className="space-y-1.5">
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Amount (GHS)" aria-label="Amount" className={field} />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What for? e.g. supplier, light bill" aria-label="Reason" className={field} />
        <button
          onClick={() => {
            const r = addCashNote({ kind: "money_out", amountGHS: Number(amount), method: "cash", reason });
            setError(r.ok ? "" : salesErrorText[r.error]);
            if (r.ok) {
              setAmount("");
              setReason("");
            }
          }}
          className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold"
        >
          Save
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-gl-red mt-2">{error}</p>}
      <ul className="mt-3">
        {notes.map((n) => (
          <li key={n.id} className={`flex justify-between gap-2 py-2 border-b border-gl-border text-xs text-gl-text ${n.voided ? "line-through opacity-60" : ""}`}>
            <span>
              {n.kind === "money_out" ? n.reason : "Debt paid"} · GHS {formatMoney(n.amountGHS)} {n.method === "momo" ? "(MoMo)" : ""}
            </span>
            {!n.voided && (
              <button onClick={() => voidCashNote(n.id)} className="font-semibold text-gl-brand">Strike out</button>
            )}
          </li>
        ))}
      </ul>
      <TillTabs active="/dashboard" />
    </div>
  );
}
