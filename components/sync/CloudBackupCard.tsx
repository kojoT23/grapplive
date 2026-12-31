"use client";

import Link from "next/link";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { OnlineCopy } from "@/components/sync/OnlineCopy";
import { useTillShop } from "@/components/till/shared";
import { debtChanges } from "@/lib/sync/debtSync";
import { inAccount, unsent, unsentFixes, unsentVoids, useSaleSyncStore } from "@/lib/sync/saleSync";

export function CloudBackupCard() {
  const { sellerId, isAttendant } = useShopOperator();
  const entries = useSalesBookStore((s) => s.entries);
  const { token, bookId, done, refused, voidsDone, fixesDone, sent } = useSaleSyncStore();
  const customers = useSalesBookStore((s) => s.customers);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const { shopName } = useTillShop();
  if (isAttendant) return null;

  const signedIn = !!token && !!bookId && inAccount(sellerId, bookId);
  const waiting = unsent(entries, sellerId, done, refused).length + unsentVoids(entries, sellerId, done, voidsDone ?? []).length + unsentFixes(entries, sellerId, done, fixesDone ?? []).length + debtChanges(customers, cashNotes, sellerId, sent ?? {}).length;

  return (
    <div className="border border-gl-border-strong rounded-lg p-3 mb-4 text-xs text-gl-text">
      <h2 className="font-semibold mb-1">Online copy of new sales (test)</h2>
      {signedIn ? (
        <>
          <p role="status">{waiting ? `${waiting} change${waiting === 1 ? "" : "s"} not sent yet` : "All sales and debts sent"}</p>
          {refused.length > 0 && <p>{refused.length} refused by the server</p>}
          <OnlineCopy shop={shopName} />
        </>
      ) : (
        <p>
          <Link href="/auth/signup" className="underline">Log in again</Link> to keep an online copy.
        </p>
      )}
      <p className="text-gl-text-secondary mt-1">The full copy is saved once a day. Keep saving your backup file too.</p>
    </div>
  );
}
