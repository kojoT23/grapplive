"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { LOSS_REASONS, type QuickItem } from "@/lib/sales/types";

// Stock that left the shelf without a sale (7-B36).
export function WriteOff({ item, onDone }: { item: QuickItem; onDone: () => void }) {
  const writeOff = useSalesBookStore((s) => s.writeOff);
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="mt-1.5 space-y-1.5">
      <label className="block text-xs text-gl-text-secondary">
        How many to remove, then why
        <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none" />
      </label>
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
      <div className="grid grid-cols-3 gap-1.5">
        {LOSS_REASONS.map((reason) => (
          <button
            key={reason}
            onClick={() => {
              const r = writeOff(item.id, { quantity: Number(quantity), reason });
              if (!r.ok) return setError(salesErrorText[r.error]);
              onDone();
            }}
            className="border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text"
          >
            {reason}
          </button>
        ))}
      </div>
      <button onClick={onDone} className="text-xs font-semibold text-gl-text-secondary py-1">Cancel</button>
    </div>
  );
}
