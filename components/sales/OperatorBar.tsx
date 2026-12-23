"use client";

import { useState } from "react";
import { IconUserCircle, IconX } from "@tabler/icons-react";
import { useCashCount } from "@/components/till/CashCount";
import { PinPad } from "@/components/ui/PinPad";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useShopTeamStore, type Attendant } from "@/lib/store/useShopTeamStore";

const pinProblemText = {
  wrong_pin: "Wrong PIN. Try again.",
  locked: "Too many wrong tries. Locked for 5 minutes.",
  invalid: "That didn't work. Try again.",
  forbidden: "You can't switch here.",
} as const;

// Who is recording? Shown only once the owner has set up a team. Choosing a
// person asks for their PIN, so the next person at the till can't record as them.
function SwitchSheet({ onClose }: { onClose: () => void }) {
  const { actor, attendants } = useShopOperator();
  const switchToOwner = useShopTeamStore((s) => s.switchToOwner);
  const switchToAttendant = useShopTeamStore((s) => s.switchToAttendant);
  const [target, setTarget] = useState<"owner" | Attendant | null>(null);
  const [error, setError] = useState("");
  const count = useCashCount();

  const enter = (pin: string) => {
    if (!target) return;
    const result = target === "owner" ? switchToOwner(pin) : switchToAttendant(target.id, pin);
    if (result === "ok") {
      count.save(target === "owner" ? "Owner" : target.name);
      onClose();
    }
    else setError(pinProblemText[result]);
  };

  const name = target === "owner" ? "the owner" : target?.name;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Who is recording?"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] md:max-w-[720px] bg-white rounded-t-2xl px-4 pt-5 pb-6"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[13px] font-semibold text-gl-text">{target ? `Enter ${name === "the owner" ? "the owner's" : `${name}'s`} PIN` : "Who is recording?"}</h2>
          <button onClick={onClose} aria-label="Close" className="active:opacity-60">
            <IconX size={18} className="text-gl-text-secondary" />
          </button>
        </div>

        {target ? (
          <>
            {count.field}
            {count.ready && <PinPad onComplete={enter} error={error} />}
            <button
              onClick={() => {
                setTarget(null);
                setError("");
              }}
              className="block mx-auto mt-3 text-xs font-semibold text-gl-brand active:opacity-60"
            >
              Choose someone else
            </button>
          </>
        ) : (
          <ul className="space-y-2">
            <li>
              <button
                onClick={() => setTarget("owner")}
                disabled={actor.role === "owner"}
                className="w-full text-left border border-gl-border-strong rounded-lg px-3 py-2.5 text-xs font-semibold text-gl-text disabled:opacity-50 active:bg-gl-bg-muted"
              >
                Owner{actor.role === "owner" ? " (you, now)" : ""}
              </button>
            </li>
            {attendants.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => setTarget(a)}
                  disabled={actor.role === "attendant" && actor.id === a.id}
                  className="w-full text-left border border-gl-border-strong rounded-lg px-3 py-2.5 text-xs font-semibold text-gl-text disabled:opacity-50 active:bg-gl-bg-muted"
                >
                  {a.name}
                  {actor.role === "attendant" && actor.id === a.id ? " (you, now)" : ""}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function OperatorBar() {
  const { actor, teamSetup } = useShopOperator();
  const [open, setOpen] = useState(false);
  if (!teamSetup) return null;
  return (
    <>
      <div className="mx-3 md:mx-5 mb-2 flex items-center justify-between bg-gl-bg-muted rounded-lg px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs text-gl-text min-w-0">
          <IconUserCircle size={16} aria-hidden="true" className="shrink-0" />
          <span className="truncate">
            Recording as <span className="font-semibold">{actor.name}</span> ({actor.role})
          </span>
        </span>
        <button onClick={() => setOpen(true)} className="text-xs font-semibold text-gl-brand px-2 py-1 active:opacity-60 shrink-0">
          Switch
        </button>
      </div>
      {open && <SwitchSheet onClose={() => setOpen(false)} />}
    </>
  );
}
