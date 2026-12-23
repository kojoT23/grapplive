"use client";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { OperatorBar } from "@/components/sales/OperatorBar";
import { TillTeam } from "@/components/till/TillTeam";
import { useTillShop } from "@/components/till/shared";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useShopTeamStore, type TeamError } from "@/lib/store/useShopTeamStore";
import { formatWhen } from "@/lib/utils/formatWhen";

const teamErrorText: Record<TeamError, string> = {
  forbidden: "Only the owner can do this.",
  invalid_name: "Enter a name (up to 40 letters).",
  invalid_pin: "The PIN must be exactly 4 digits.",
  name_taken: "You already have someone with that name.",
  pin_taken: "That PIN is already used by someone else here. Pick another.",
  owner_pin_needed: "Set your own PIN first.",
  not_found: "That person can't be found.",
};

const pinInput =
  "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none focus:border-gl-brand tracking-widest";

function PinField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-gl-text mb-1">
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        className={pinInput}
      />
    </div>
  );
}

// The owner sets who else works the shop's phone. Attendants can record sales and
// close the day, nothing else. Nobody is deleted: someone who leaves is removed
// from the list but stays on record.
export default function TeamPage() {
  const { isChecking } = useRequireAuth("sell");
  const { sellerId, teamSetup, attendants } = useShopOperator();
  const members = useShopTeamStore((s) => s.membersBySeller[sellerId]);
  const setOwnerPin = useShopTeamStore((s) => s.setOwnerPin);
  const addAttendant = useShopTeamStore((s) => s.addAttendant);
  const resetAttendantPin = useShopTeamStore((s) => s.resetAttendantPin);
  const disableAttendant = useShopTeamStore((s) => s.disableAttendant);

  const { walkIn } = useTillShop();
  const [ownerPin, setOwnerPinText] = useState("");
  const [ownerMsg, setOwnerMsg] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [addMsg, setAddMsg] = useState("");
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [resetPin, setResetPin] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [removeFor, setRemoveFor] = useState<string | null>(null);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  if (walkIn) return <TillTeam />;

  const removed = (members ?? []).filter((a) => a.disabled);

  const saveOwnerPin = () => {
    const r = setOwnerPin(ownerPin);
    if (r.ok) {
      setOwnerPinText("");
      setOwnerMsg("Your PIN is saved.");
    } else setOwnerMsg(teamErrorText[r.error]);
  };
  const add = () => {
    const r = addAttendant(name, pin);
    if (r.ok) {
      setName("");
      setPin("");
      setAddMsg("Added. Share their PIN with them in person.");
    } else setAddMsg(teamErrorText[r.error]);
  };
  const reset = (id: string) => {
    const r = resetAttendantPin(id, resetPin);
    if (r.ok) {
      setResetFor(null);
      setResetPin("");
      setResetMsg("The new PIN is saved.");
    } else setResetMsg(teamErrorText[r.error]);
  };

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href={walkIn ? "/dashboard" : "/sales"} aria-label="Back" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Team</h1>
      </div>

      <OperatorBar />
      <div className="px-3 md:px-5 space-y-2.5">
        <p className="text-xs text-gl-text-secondary">
          Attendants use this phone to record sales and close the day. They can&apos;t see payouts, reports or past days, or change products. Each has a PIN, so the sales book
          knows who recorded what. This is a lock for a shared phone, not full security.
        </p>

        <section className="border border-gl-border rounded-lg p-3" aria-label="Your PIN">
          <h2 className="text-xs font-semibold text-gl-text mb-1">{teamSetup ? "Change your PIN" : "Set your owner PIN"}</h2>
          <p className="text-xs text-gl-text-secondary mb-2">You need it to switch back to owner after an attendant has used the phone.</p>
          <PinField id="owner-pin" label="Your 4-digit PIN" value={ownerPin} onChange={(v) => { setOwnerPinText(v); setOwnerMsg(""); }} />
          {ownerMsg && (
            <p className="text-xs text-gl-text-secondary mt-1.5" role="status">
              {ownerMsg}
            </p>
          )}
          <button onClick={saveOwnerPin} className="w-full mt-2 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
            Save my PIN
          </button>
        </section>

        <section className="border border-gl-border rounded-lg p-3" aria-label="Attendants">
          <h2 className="text-xs font-semibold text-gl-text mb-2">Attendants ({attendants.length})</h2>
          {attendants.length > 0 && (
            <ul className="space-y-2 mb-3">
              {attendants.map((a) => (
                <li key={a.id} className="border border-gl-border rounded-lg px-3 py-2">
                  <p className="text-xs font-semibold text-gl-text">{a.name}</p>
                  <p className="text-xs text-gl-text-secondary">Added {formatWhen(a.createdAt)}</p>
                  {resetFor === a.id ? (
                    <div className="mt-1.5">
                      <PinField id={`reset-${a.id}`} label="New 4-digit PIN" value={resetPin} onChange={(v) => { setResetPin(v); setResetMsg(""); }} />
                      {resetMsg && (
                        <p className="text-xs text-gl-red mt-1" role="alert">
                          {resetMsg}
                        </p>
                      )}
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => reset(a.id)} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80">
                          Save new PIN
                        </button>
                        <button onClick={() => { setResetFor(null); setResetPin(""); setResetMsg(""); }} className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : removeFor === a.id ? (
                    <div className="mt-1.5">
                      <p className="text-xs text-gl-text mb-1.5">Remove {a.name}? Their past entries stay in the book.</p>
                      <div className="flex gap-2">
                        <button onClick={() => { disableAttendant(a.id); setRemoveFor(null); }} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80">
                          Yes, remove
                        </button>
                        <button onClick={() => setRemoveFor(null)} className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
                          Keep
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-4 mt-1">
                      <button onClick={() => { setResetFor(a.id); setRemoveFor(null); setResetMsg(""); }} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
                        Change PIN
                      </button>
                      <button onClick={() => { setRemoveFor(a.id); setResetFor(null); }} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {resetMsg && resetFor === null && (
            <p className="text-xs text-gl-text-secondary mb-2" role="status">
              {resetMsg}
            </p>
          )}

          <h3 className="text-xs font-semibold text-gl-text mb-1">Add an attendant</h3>
          {!teamSetup && <p className="text-xs text-gl-amber mb-1.5">Set your own PIN above first.</p>}
          <label htmlFor="att-name" className="block text-xs text-gl-text-secondary mb-0.5">
            Name
          </label>
          <input id="att-name" value={name} onChange={(e) => { setName(e.target.value); setAddMsg(""); }} maxLength={40} className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-2 focus:border-gl-brand" />
          <PinField id="att-pin" label="Their 4-digit PIN" value={pin} onChange={(v) => { setPin(v); setAddMsg(""); }} />
          {addMsg && (
            <p className="text-xs text-gl-text-secondary mt-1.5" role="status">
              {addMsg}
            </p>
          )}
          <button onClick={add} className="w-full mt-2 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold active:opacity-80">
            Add attendant
          </button>
        </section>

        {removed.length > 0 && (
          <section className="border border-gl-border rounded-lg p-3" aria-label="Removed attendants">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Removed</h2>
            <ul>
              {removed.map((a) => (
                <li key={a.id} className="text-xs text-gl-text-secondary py-0.5">
                  {a.name}: removed {a.disabled && formatWhen(a.disabled.at)}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
