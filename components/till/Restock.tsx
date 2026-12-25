"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { formatMoney } from "@/lib/money";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import type { QuickItem } from "@/lib/sales/types";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

// Stock that arrived, and what was paid for all of it (7-B33).
export function Restock({ item, onDone }: { item: QuickItem; onDone: () => void }) {
  const restock = useSalesBookStore((s) => s.restock);
  const [quantity, setQuantity] = useState("");
  const [paid, setPaid] = useState("");
  const [fromTill, setFromTill] = useState(false);
  const [error, setError] = useState("");
  const each = Number(paid) / Number(quantity);

  return (
    <div className="mt-1.5 space-y-1.5">
      <label className="block text-xs text-gl-text-secondary">
        How many arrived
        <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" className={field} />
      </label>
      <label className="block text-xs text-gl-text-secondary">
        Total you paid (GHS)
        <input value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" className={field} />
      </label>
      {Number.isFinite(each) && each > 0 && (
        <p className={`text-xs ${each >= item.priceGHS ? "font-semibold text-gl-red" : "text-gl-text-secondary"}`}>
          GHS {formatMoney(each)} each. You sell at GHS {formatMoney(item.priceGHS)}.
        </p>
      )}
      {item.stockCount === undefined && (
        <p className="text-xs text-gl-text-secondary">Counting starts from what arrived. If you already had some, fix the number under Edit.</p>
      )}
      <label className="flex items-center gap-2 text-xs text-gl-text py-1">
        <input type="checkbox" checked={fromTill} onChange={(e) => setFromTill(e.target.checked)} className="w-5 h-5 accent-gl-brand" />
        Paid with cash from the till
      </label>
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            const r = restock(item.id, { quantity: Number(quantity), paidGHS: Number(paid), fromTill });
            if (!r.ok) return setError(salesErrorText[r.error]);
            onDone();
          }}
          className="bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold"
        >
          Add stock
        </button>
        <button onClick={onDone} className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text">Cancel</button>
      </div>
    </div>
  );
}
