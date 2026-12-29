"use client";

import { useState } from "react";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { OnlineCopy } from "@/components/sync/OnlineCopy";
import { useTillShop } from "@/components/till/shared";
import { debtChanges } from "@/lib/sync/debtSync";
import { unsent, unsentFixes, unsentVoids, useSaleSyncStore } from "@/lib/sync/saleSync";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";

export function CloudBackupCard() {
  const { sellerId, isAttendant } = useShopOperator();
  const entries = useSalesBookStore((s) => s.entries);
  const { token, bookId, done, refused, voidsDone, fixesDone, sent, signIn } = useSaleSyncStore();
  const customers = useSalesBookStore((s) => s.customers);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const { shopName } = useTillShop();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [failed, setFailed] = useState(false);
  if (isAttendant) return null;

  const signedIn = !!token && bookId === sellerId;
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
        <>
          <input className={input} inputMode="tel" aria-label="Phone number" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <input className={input} inputMode="numeric" aria-label="Code" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button onClick={async () => setFailed(!(await signIn(phone, code, sellerId)))} className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold">
            Sign in
          </button>
          {failed && <p role="status" className="mt-1">Could not sign in. Check the number, code and signal.</p>}
        </>
      )}
      <p className="text-gl-text-secondary mt-1">The full copy is saved once a day. Keep saving your backup file too.</p>
    </div>
  );
}
