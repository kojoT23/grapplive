"use client";

import type { RiderVehicle } from "@/lib/store/useRiderIdentityStore";
import { momoNetworkLabels, type MomoNetwork } from "@/lib/rider/privateDetails";

// The plate and MoMo payout fields (ROADMAP.md §16 phase 7-B9), used when a rider sets up and
// when they change them later. The parent holds the values and checks them with the rules in
// lib/rider/privateDetails.ts. `confirmNumber` asks for the payout number twice, which is how a
// payout number is changed: a typo, or someone else's thumb, cannot slip through in one tap.
const field =
  "w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text outline-none transition-colors focus:border-gl-brand";

export type VehiclePayoutValues = { plate: string; network: MomoNetwork | ""; number: string; confirm: string };

export function VehiclePayoutFields({
  vehicle,
  values,
  onChange,
  confirmNumber,
  idPrefix,
}: {
  vehicle: RiderVehicle;
  values: VehiclePayoutValues;
  onChange: (next: VehiclePayoutValues) => void;
  confirmNumber?: boolean;
  idPrefix: string;
}) {
  const set = (patch: Partial<VehiclePayoutValues>) => onChange({ ...values, ...patch });
  return (
    <div>
      {vehicle !== "bicycle" && (
        <>
          <label htmlFor={`${idPrefix}-plate`} className="block text-xs font-semibold text-gl-text mb-1">
            Vehicle plate number
          </label>
          <input
            id={`${idPrefix}-plate`}
            value={values.plate}
            onChange={(e) => set({ plate: e.target.value })}
            placeholder="e.g. GR-4821-24"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={14}
            className={`${field} mb-3`}
          />
        </>
      )}

      <div className="text-xs font-semibold text-gl-text mb-1.5">Mobile Money for your earnings</div>
      <div className="grid grid-cols-3 gap-2 mb-2" role="group" aria-label="Mobile Money network">
        {(Object.keys(momoNetworkLabels) as MomoNetwork[]).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={values.network === n}
            onClick={() => set({ network: n })}
            className={`min-h-[44px] rounded-xl border px-1 text-xs font-semibold transition-colors ${
              values.network === n
                ? "border-gl-brand border-[1.5px] bg-gl-brand-soft-bg text-gl-brand-soft-text"
                : "border-gl-border-strong text-gl-text"
            }`}
          >
            {momoNetworkLabels[n]}
          </button>
        ))}
      </div>
      <label htmlFor={`${idPrefix}-momo`} className="sr-only">
        Mobile Money number
      </label>
      <input
        id={`${idPrefix}-momo`}
        type="tel"
        inputMode="tel"
        value={values.number}
        onChange={(e) => set({ number: e.target.value })}
        placeholder="Mobile Money number, e.g. 024 555 0192"
        autoComplete="off"
        className={`${field} mb-2`}
      />
      {confirmNumber && (
        <>
          <label htmlFor={`${idPrefix}-momo2`} className="sr-only">
            Type the Mobile Money number again
          </label>
          <input
            id={`${idPrefix}-momo2`}
            type="tel"
            inputMode="tel"
            value={values.confirm}
            onChange={(e) => set({ confirm: e.target.value })}
            placeholder="Type the number again"
            autoComplete="off"
            className={`${field} mb-2`}
          />
        </>
      )}
      <p className="text-xs text-gl-text-secondary mb-3">Your earnings are paid to this number, so check it is yours.</p>
    </div>
  );
}
