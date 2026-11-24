"use client";

import { useState } from "react";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { PRICING_LIMITS, type PricingField } from "@/lib/mock-data/pricing";

type Row = {
  field: PricingField;
  label: string;
  hint: string;
  // Rates are stored as 0–1 but edited as percentages.
  percent?: boolean;
  unit: string;
};

const ROWS: Row[] = [
  { field: "sellerCommissionRate", label: "Seller commission", hint: "Taken from the item total of each delivered order. Never on cancelled, failed or refunded orders.", percent: true, unit: "%" },
  { field: "newSellerCommissionFreeDays", label: "New seller commission-free period", hint: "Days from signing up with no commission.", unit: "days" },
  { field: "grappliveDeliveryShare", label: "GRAPPlive share of delivery fee", hint: "GRAPPlive keeps this share of each delivery fee; the rider gets the rest.", percent: true, unit: "%" },
  { field: "instantConfirmFeeGHS", label: "Instant Confirm service charge", hint: "Paid by the buyer when they choose Instant Confirm.", unit: "GHS" },
  { field: "instantConfirmFreeDeliveryMinGHS", label: "Free delivery minimum (Instant Confirm)", hint: "Per seller. Below this the buyer pays delivery even with Instant Confirm.", unit: "GHS" },
  { field: "payoutHoldDays", label: "Seller payout hold", hint: "Days after delivery before an Instant Confirm sale can be withdrawn. Released sooner if the buyer says they're happy. 0 = no hold.", unit: "days" },
  { field: "verifiedPayoutHoldDays", label: "Payout hold for ID-verified sellers", hint: "The same hold, for sellers whose ID staff have verified. Usually shorter than the one above.", unit: "days" },
];

function toDisplay(row: Row, value: number): string {
  return String(row.percent ? Math.round(value * 10000) / 100 : value);
}

function PricingRow({ row }: { row: Row }) {
  const value = usePricingStore((s) => s.pricing[row.field]);
  const setPricing = usePricingStore((s) => s.setPricing);
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const limits = PRICING_LIMITS[row.field];
  const shown = draft ?? toDisplay(row, value);
  const dirty = draft !== null && draft !== toDisplay(row, value);

  const save = () => {
    const typed = Number(draft);
    if (draft === null || draft.trim() === "" || !Number.isFinite(typed)) {
      setMessage("Enter a number.");
      return;
    }
    const result = setPricing(row.field, row.percent ? typed / 100 : typed);
    if (result === "ok") {
      setDraft(null);
      setMessage("Saved.");
    } else if (result === "invalid") {
      const lo = row.percent ? limits.min * 100 : limits.min;
      const hi = row.percent ? limits.max * 100 : limits.max;
      setMessage(`Must be between ${lo} and ${hi} ${row.unit}.`);
    } else {
      setMessage("Only GRAPPlive staff can do this.");
    }
  };

  return (
    <div className="mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3">
      <div className="text-[12px] font-semibold text-gl-text mb-0.5">{row.label}</div>
      <p className="text-xs text-gl-text-secondary mb-2">{row.hint}</p>
      <div className="flex items-center gap-2">
        <input
          inputMode="decimal"
          value={shown}
          onChange={(e) => {
            setDraft(e.target.value);
            setMessage("");
          }}
          aria-label={row.label}
          className="w-24 border border-gl-border-strong rounded-lg px-2 py-1.5 text-[12px] text-gl-text bg-transparent"
        />
        <span className="text-xs text-gl-text-secondary flex-1">{row.unit}</span>
        <button
          onClick={save}
          disabled={!dirty}
          className="bg-gl-brand text-white text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40 active:opacity-80"
        >
          Save
        </button>
      </div>
      {message && <div className="text-xs text-gl-text-secondary mt-1.5">{message}</div>}
    </div>
  );
}

// Every rate GRAPPlive charges, editable by staff (ROADMAP.md §15). Changes
// apply to orders placed from now on; orders already placed keep the fees they
// were created with.
export function PricingBoard() {
  const updatedAt = usePricingStore((s) => s.updatedAt);
  const resetPricing = usePricingStore((s) => s.resetPricing);
  const [confirming, setConfirming] = useState(false);

  return (
    <div>
      {ROWS.map((row) => (
        <PricingRow key={row.field} row={row} />
      ))}
      <div className="mx-3 md:mx-5 mt-3 flex items-center gap-2">
        <div className="text-xs text-gl-text-secondary flex-1">
          {updatedAt ? `Last changed ${new Date(updatedAt).toLocaleString("en-GB")}` : "Using the default rates."}
        </div>
        <button
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            resetPricing();
            setConfirming(false);
          }}
          className="text-xs font-semibold text-gl-red active:opacity-60"
        >
          {confirming ? "Tap again to reset all" : "Reset to defaults"}
        </button>
      </div>
    </div>
  );
}
