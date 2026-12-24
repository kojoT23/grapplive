"use client";

import { useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import type { ShopCustomer } from "@/lib/sales/types";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none";

// The owner's settings for one customer (7-B32b): phone, credit limit and pay-by date.
export function CustomerTerms({ customer, onDone }: { customer: ShopCustomer; onDone: () => void }) {
  const save = useSalesBookStore((s) => s.updateCustomer);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [creditLimit, setCreditLimit] = useState(customer.creditLimitGHS?.toString() ?? "");
  const [payBy, setPayBy] = useState(customer.payBy ?? "");
  const [error, setError] = useState("");

  return (
    <div className="space-y-1.5 mb-1.5">
      <label className="block text-xs text-gl-text-secondary">
        Phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={field} />
      </label>
      <label className="block text-xs text-gl-text-secondary">
        Credit limit for attendants (empty = not approved)
        <input value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} inputMode="decimal" className={field} />
      </label>
      <label className="block text-xs text-gl-text-secondary">
        Pay by (optional)
        <input type="date" value={payBy} onChange={(e) => setPayBy(e.target.value)} className={field} />
      </label>
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
      <button
        onClick={() => {
          const r = save(customer.id, { phone, creditLimit, payBy });
          if (!r.ok) return setError(salesErrorText[r.error]);
          onDone();
        }}
        className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold"
      >
        Save
      </button>
    </div>
  );
}
