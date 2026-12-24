"use client";

import { EntryRow } from "@/components/sales/EntryRow";
import { salesErrorText } from "@/components/sales/errors";
import { MomoToCheck } from "@/components/till/MomoToCheck";
import { ReceiptButton, TillTabs, useTillShop } from "@/components/till/shared";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { openDayOf } from "@/lib/sales/rules";

// The open day's sales, to send a receipt again or void a mistake. Earlier days are under Past days.
export default function ReceiptsPage() {
  const { isChecking } = useRequireAuth("sell", { allowAttendant: true });
  const { shopName } = useTillShop();
  const { sellerId, isAttendant } = useShopOperator();
  const { entries, days, hasHydrated, voidEntry } = useSalesBookStore();
  if (isChecking || !hasHydrated) return null;
  const day = openDayOf(days, sellerId);
  const sales = entries.filter((e) => day && e.dayId === day.id && e.kind === "sale");

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-2">Receipts</h1>
      <MomoToCheck />
      {sales.length === 0 && <p className="text-xs text-gl-text-secondary">No sales yet in this day.</p>}
      <ul className="space-y-2">
        {sales.map((e) => (
          <EntryRow
            key={e.id}
            entry={e}
            action={isAttendant && e.payment === "owing" ? undefined : "void"}
            onAction={(entry, reason) => {
              const r = voidEntry(entry.id, reason);
              return r.ok ? "" : salesErrorText[r.error];
            }}
            extra={e.voided ? undefined : <ReceiptButton entry={e} shop={shopName} />}
          />
        ))}
      </ul>
      <TillTabs active="/sales/receipts" />
    </div>
  );
}
