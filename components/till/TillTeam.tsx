"use client";

import Link from "next/link";
import { useState } from "react";
import { IconArrowLeft } from "@tabler/icons-react";
import { OperatorBar } from "@/components/sales/OperatorBar";
import { PinPad } from "@/components/ui/PinPad";
import { useCashCount } from "./CashCount";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useShopTeamStore } from "@/lib/store/useShopTeamStore";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text outline-none";
const primary = "w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold";
const digits = (v: string) => v.replace(/\D/g, "");

// The walk-in shop's attendants: your PIN once, a name and PIN for each helper, and one tap to
// hand them the phone (ROADMAP.md §16 phase 7-B30).
export function TillTeam() {
  const { teamSetup, attendants } = useShopOperator();
  const { setOwnerPin, addAttendant, disableAttendant, switchToAttendant } = useShopTeamStore.getState();
  const [ownerPin, setPinText] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [handTo, setHandTo] = useState("");
  const [removing, setRemoving] = useState("");
  const [message, setMessage] = useState("");
  const count = useCashCount();

  const add = () => {
    const r = addAttendant(name, pin);
    if (!r.ok) {
      return setMessage(
        r.error === "pin_taken" ? "Someone already uses that PIN." : r.error === "name_taken" ? "That name is already there." : "Enter a name and 4 numbers."
      );
    }
    setName("");
    setPin("");
    setMessage("Added. Tell them their PIN.");
  };

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href="/dashboard" aria-label="Back" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Attendants</h1>
      </div>
      <OperatorBar />
      <div className="px-3 md:px-5 space-y-2.5">
        <p className="text-xs text-gl-text-secondary">People who sell for you on this phone. They can sell, but can&apos;t take money out or see past days.</p>
        {!teamSetup ? (
          <>
            <input type="password" inputMode="numeric" maxLength={4} value={ownerPin} onChange={(e) => setPinText(digits(e.target.value))} placeholder="First, choose your own 4-number PIN" aria-label="Your PIN" className={field} />
            <button onClick={() => setMessage(setOwnerPin(ownerPin).ok ? "" : "Use 4 numbers.")} className={primary}>Save my PIN</button>
          </>
        ) : (
          <>
            {attendants.map((a) => (
              <div key={a.id} className="border border-gl-border rounded-lg p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-gl-text">{a.name}</span>
                  <button onClick={() => { setHandTo(handTo === a.id ? "" : a.id); setMessage(""); }} className="bg-gl-brand text-white rounded-lg px-3 py-2 text-xs font-semibold">
                    Give phone
                  </button>
                </div>
                {handTo === a.id && count.field}
                {handTo === a.id && count.ready && (
                  <PinPad
                    onComplete={(entered) => {
                      const result = switchToAttendant(a.id, entered);
                      if (result === "ok") {
                        count.save(a.name);
                        setHandTo("");
                      }
                      setMessage(result === "ok" ? `${a.name} is now selling.` : result === "locked" ? "Too many wrong tries. Wait 5 minutes." : "Wrong PIN.");
                    }}
                    error=""
                  />
                )}
                {removing === a.id ? (
                  <button onClick={() => disableAttendant(a.id)} className="text-xs font-semibold text-gl-red py-1">Yes, remove {a.name}</button>
                ) : (
                  <button onClick={() => setRemoving(a.id)} className="text-xs font-semibold text-gl-text-secondary py-1">Remove</button>
                )}
              </div>
            ))}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Attendant's name" aria-label="Attendant's name" className={field} />
            <input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(digits(e.target.value))} placeholder="Their 4-number PIN" aria-label="Their PIN" className={field} />
            <button onClick={add} className={primary}>Add attendant</button>
          </>
        )}
        {message && <p role="status" className="text-xs text-gl-text">{message}</p>}
      </div>
    </div>
  );
}
