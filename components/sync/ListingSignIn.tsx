"use client";

import { useState } from "react";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSaleSyncStore } from "@/lib/sync/saleSync";

const input = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text bg-transparent mb-2";

export function ListingSignIn() {
  const { sellerId, isAttendant } = useShopOperator();
  const { token, bookId, signIn } = useSaleSyncStore();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [failed, setFailed] = useState(false);
  if (isAttendant) return null;

  return (
    <div className="mx-3 md:mx-5 mb-2 border border-gl-border-strong rounded-lg p-3 text-xs text-gl-text">
      {token && bookId === sellerId ? (
        <p>Your live listings are shared online (test).</p>
      ) : (
        <>
          <p className="font-semibold mb-2">Sign in to show your listings on other phones (test)</p>
          <input className={input} inputMode="tel" aria-label="Phone number" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <input className={input} inputMode="numeric" aria-label="Code" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button onClick={async () => setFailed(!(await signIn(phone, code, sellerId)))} className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold">
            Sign in
          </button>
          {failed && <p role="status" className="mt-1">Could not sign in. Check the number, code and signal.</p>}
        </>
      )}
    </div>
  );
}
