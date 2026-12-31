"use client";

import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useVerificationStore } from "@/lib/store/useVerificationStore";
import { useRiderIdStore } from "@/lib/store/useRiderIdStore";
import { useProductChecks } from "@/lib/dashboard/productChecks";
import { buildAudit } from "@/lib/dashboard/audit";

export function AuditLog() {
  const orders = useOrdersStore((s) => s.orders);
  const sellerChecks = useVerificationStore((s) => s.requests);
  const riderChecks = useRiderIdStore((s) => s.submissions);
  const products = useProductChecks((s) => s.decisions);
  const events = buildAudit(orders, sellerChecks, riderChecks, Object.entries(products).map(([id, d]) => ({ id, ...d })));

  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px] text-gl-text">
      <p className="text-xs text-gl-text-secondary">
        Voided orders and ID decisions saved in this browser. This isn&apos;t a tamper-proof record; that needs the backend.
      </p>
      {events.length === 0 && <p className="text-[13px]">No staff actions recorded yet.</p>}
      {events.map((e) => (
        <div key={e.key} className="bg-white border border-gl-border rounded-xl px-4 py-3">
          <div className="text-[13px]">{e.what}</div>
          <div className="text-xs text-gl-text-secondary">
            {new Date(e.at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })} · {e.who || "Staff"}
          </div>
        </div>
      ))}
    </div>
  );
}
