"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { formatMoney } from "@/lib/money";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { formatWhen } from "@/lib/utils/formatWhen";

// MoMo money with no SMS reference yet: sales and debt payments, any day (7-B32c).
export function MomoToCheck() {
  const { sellerId } = useShopOperator();
  const { entries, cashNotes, customers, setMomoRef } = useSalesBookStore();
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const waiting = [
    ...entries.filter((e) => e.payment === "momo" && e.kind === "sale").map((e) => ({ ...e, amount: e.totalGHS, at: e.soldAt })),
    ...cashNotes.filter((n) => n.method === "momo" && n.kind === "debt_payment").map((n) => ({ ...n, amount: n.amountGHS })),
  ]
    .filter((x) => x.sellerId === sellerId && !x.momoRef && !x.voided)
    .sort((a, b) => b.at - a.at);
  if (waiting.length === 0) return null;

  return (
    <div className="bg-gl-amber-soft-bg rounded-lg px-3 py-2 mb-3">
      <p className="text-xs font-semibold text-gl-text">MoMo to check: {waiting.length}</p>
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
      {waiting.map((x) => (
        <div key={x.id} className="py-1.5">
          <p className="text-xs text-gl-text">
            GHS {formatMoney(x.amount)} · {formatWhen(x.at)}
            {x.customerId ? ` · ${customers.find((c) => c.id === x.customerId)?.name}` : ""}
          </p>
          <div className="flex gap-1.5">
            <input value={refs[x.id] ?? ""} onChange={(e) => setRefs((r) => ({ ...r, [x.id]: e.target.value }))} placeholder="SMS reference" aria-label={`Reference for GHS ${formatMoney(x.amount)}`} className="flex-1 min-w-0 border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text bg-white outline-none" />
            <button
              onClick={() => {
                const r = setMomoRef(x.id, refs[x.id] ?? "");
                setError(r.ok ? "" : salesErrorText[r.error]);
              }}
              className="bg-gl-brand text-white rounded-lg px-3 text-xs font-semibold"
            >
              Save
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
