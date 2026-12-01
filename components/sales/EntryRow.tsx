"use client";

import { useState, type ReactNode } from "react";
import { actorLabel, paymentLabels, sourceLabels, ghs } from "@/lib/sales/rules";
import type { SaleEntry } from "@/lib/sales/types";
import { formatWhen } from "@/lib/utils/formatWhen";

const timeOnly = (ms: number) => new Date(ms).toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit" });

type Props = {
  entry: SaleEntry;
  // What the person looking at it may do: void a same-day mistake, correct an entry
  // from a closed day (owner only), or nothing.
  action?: "void" | "correct";
  // The action's result, as a message to show ("" when it worked).
  onAction?: (entry: SaleEntry, reason: string, cashHandedBackToday: boolean) => string;
  showDate?: boolean;
  corrected?: boolean; // an earlier correction already cancelled this sale out
  extra?: ReactNode; // anything else to show under the entry (a link, say)
};

export function EntryRow({ entry, action, onAction, showDate, corrected, extra }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [cashBack, setCashBack] = useState(false);
  const [error, setError] = useState("");

  const isCorrection = entry.kind === "correction";
  const summary = entry.lines.map((l) => `${l.quantity}× ${l.name}`).join(", ");
  const dimmed = entry.voided || corrected;

  const submit = () => {
    if (!onAction) return;
    const message = onAction(entry, reason, cashBack);
    if (message) setError(message);
    else {
      setOpen(false);
      setReason("");
      setError("");
    }
  };

  return (
    <li className="border border-gl-border rounded-lg px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className={`min-w-0 ${dimmed ? "opacity-60" : ""}`}>
          <p className={`text-xs font-semibold text-gl-text ${entry.voided ? "line-through" : ""}`}>{summary}</p>
          <p className="text-xs text-gl-text-secondary">
            {showDate ? formatWhen(entry.enteredAt) : timeOnly(entry.enteredAt)} · {actorLabel(entry.by)} · {paymentLabels[entry.payment]} · {sourceLabels[entry.source]}
          </p>
        </div>
        <p className={`text-xs font-semibold shrink-0 ${entry.voided ? "line-through text-gl-text-muted" : isCorrection ? "text-gl-red" : "text-gl-text"}`}>
          {entry.totalGHS < 0 ? `-${ghs(Math.abs(entry.totalGHS))}` : ghs(entry.totalGHS)}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-1">
        {isCorrection && <span className="text-xs bg-gl-amber-soft-bg text-gl-amber-soft-text rounded px-1.5 py-0.5">Correction</span>}
        {entry.replacesEntryId && <span className="text-xs bg-gl-amber-soft-bg text-gl-amber-soft-text rounded px-1.5 py-0.5">Replaces an earlier sale</span>}
        {corrected && <span className="text-xs bg-gl-amber-soft-bg text-gl-amber-soft-text rounded px-1.5 py-0.5">Corrected later</span>}
        {entry.voided && <span className="text-xs bg-gl-bg-muted text-gl-text-secondary rounded px-1.5 py-0.5">Voided</span>}
        {entry.lines.some((l) => l.unitPriceGHS !== l.listPriceGHS) && !isCorrection && (
          <span className="text-xs bg-gl-bg-muted text-gl-text-secondary rounded px-1.5 py-0.5">Price changed</span>
        )}
        {!isCorrection && entry.lines.some((l) => l.stockTaken < l.quantity && !entry.voided) && (
          <span className="text-xs bg-gl-amber-soft-bg text-gl-amber-soft-text rounded px-1.5 py-0.5">Stock was lower than sold</span>
        )}
        {entry.sync === "pending" && <span className="text-xs bg-gl-bg-muted text-gl-text-secondary rounded px-1.5 py-0.5">Saved on this phone</span>}
      </div>

      {entry.voided && (
        <p className="text-xs text-gl-text-secondary mt-1">
          Voided by {actorLabel(entry.voided.by)} at {timeOnly(entry.voided.at)}: {entry.voided.reason}
        </p>
      )}
      {isCorrection && entry.reason && <p className="text-xs text-gl-text-secondary mt-1">Why: {entry.reason}</p>}
      {entry.note && <p className="text-xs text-gl-text-secondary mt-1">Note: {entry.note}</p>}

      {extra}

      {action && onAction && !entry.voided && !corrected && !isCorrection && (
        <div className="mt-1.5">
          {open ? (
            <div>
              <label htmlFor={`reason-${entry.id}`} className="block text-xs font-semibold text-gl-text mb-1">
                {action === "void" ? "Why are you voiding this sale?" : "Why is this sale being corrected?"}
              </label>
              <input
                id={`reason-${entry.id}`}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError("");
                }}
                maxLength={120}
                className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 focus:border-gl-brand"
              />
              {action === "correct" && entry.payment === "cash" && (
                <label className="flex items-start gap-2 text-xs text-gl-text mb-1.5">
                  <input type="checkbox" checked={cashBack} onChange={(e) => setCashBack(e.target.checked)} className="mt-0.5" />
                  <span>The money went back out of the till today (for example a cash refund)</span>
                </label>
              )}
              {error && (
                <p className="text-xs text-gl-red mb-1.5" role="alert">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <button onClick={submit} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80">
                  {action === "void" ? "Void this sale" : "Correct this sale"}
                </button>
                <button
                  onClick={() => {
                    setOpen(false);
                    setError("");
                  }}
                  className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setOpen(true)} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
              {action === "void" ? "Void" : "Correct"}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
