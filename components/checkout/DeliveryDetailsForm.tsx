"use client";

import { useState } from "react";
import { IconMapPin } from "@tabler/icons-react";
import { useLocationStore } from "@/lib/store/useLocationStore";
import { getCurrentPin, type PinResult } from "@/lib/utils/getCurrentPin";
import type { DeliveryDetailsForm as FormState } from "@/lib/hooks/useDeliveryDetailsForm";

const pinErrorMessages: Record<Extract<PinResult, { ok: false }>["reason"], string> = {
  denied: "Location is turned off for this site. Turn it on in your browser settings, or add a landmark instead.",
  unavailable: "Couldn't find your location. Try again outdoors, or add a landmark instead.",
  unsupported: "This browser can't share location. Add a landmark instead.",
  timeout: "That took too long. Try again, or add a landmark instead.",
};

// Name, digital address, landmark and a one-tap "share my current location"
// — what a rider needs to find the customer. Used by both checkouts.
export function DeliveryDetailsForm({ form }: { form: FormState }) {
  const areaName = useLocationStore((s) => s.areaName);
  const [isLocating, setIsLocating] = useState(false);
  const [pinError, setPinError] = useState("");
  const { details, errors } = form;

  const handleSharePin = async () => {
    setIsLocating(true);
    setPinError("");
    const result = await getCurrentPin();
    setIsLocating(false);
    if (result.ok) form.setPin(result.pin);
    else setPinError(pinErrorMessages[result.reason]);
  };

  return (
    <div className="border border-gl-border rounded-lg p-3 mb-4">
      <h2 className="text-xs font-semibold text-gl-text mb-0.5">Delivery details</h2>
      <p className="text-xs text-gl-text-secondary mb-2.5">
        {areaName ? `Delivering in ${areaName}. ` : ""}Your rider sees these only once they accept your order.
      </p>
      {/* Each field has a real label that stays on screen (a placeholder disappears
          as soon as you type, and screen readers don't treat it as a label). */}
      <label htmlFor="delivery-name" className="block text-xs font-semibold text-gl-text mb-1">
        Your name
      </label>
      <input
        id="delivery-name"
        type="text"
        value={details.name}
        onChange={(e) => form.update("name", e.target.value)}
        placeholder="Your name"
        autoComplete="name"
        aria-invalid={Boolean(errors.name)}
        aria-describedby={errors.name ? "delivery-name-error" : undefined}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[12px] text-gl-text outline-none mb-1 transition-colors focus:border-gl-brand"
      />
      {errors.name && (
        <p id="delivery-name-error" className="text-xs text-gl-red mb-1">
          {errors.name}
        </p>
      )}
      <label htmlFor="delivery-address" className="block text-xs font-semibold text-gl-text mt-2 mb-1">
        Digital address <span className="font-normal text-gl-text-secondary">(optional)</span>
      </label>
      <input
        id="delivery-address"
        type="text"
        value={details.digitalAddress}
        onChange={(e) => form.update("digitalAddress", e.target.value)}
        placeholder="e.g. GA-123-4567"
        autoCapitalize="characters"
        aria-invalid={Boolean(errors.digitalAddress)}
        aria-describedby={errors.digitalAddress ? "delivery-address-error" : undefined}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[12px] text-gl-text outline-none mb-1 transition-colors focus:border-gl-brand"
      />
      {errors.digitalAddress && (
        <p id="delivery-address-error" className="text-xs text-gl-red mb-1">
          {errors.digitalAddress}
        </p>
      )}
      <label htmlFor="delivery-landmark" className="block text-xs font-semibold text-gl-text mt-2 mb-1">
        Landmark or directions
      </label>
      <textarea
        id="delivery-landmark"
        value={details.landmark}
        onChange={(e) => form.update("landmark", e.target.value)}
        placeholder="e.g. opposite the Shell station, blue gate"
        rows={2}
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[12px] text-gl-text outline-none transition-colors focus:border-gl-brand resize-none"
      />

      <div className="mt-2.5">
        {details.pin ? (
          <div className="flex items-center justify-between border border-gl-brand rounded-lg px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gl-brand">
              <IconMapPin size={14} /> Location shared
              <span className="font-normal text-gl-text-secondary">· within {details.pin.accuracyM} m</span>
            </div>
            <button onClick={() => form.setPin(undefined)} className="text-xs text-gl-text-secondary active:opacity-60">
              Remove
            </button>
          </div>
        ) : (
          <button
            onClick={handleSharePin}
            disabled={isLocating}
            className="w-full flex items-center justify-center gap-1.5 border border-gl-brand text-gl-brand rounded-lg py-2 text-xs font-semibold active:bg-gl-brand-soft-bg transition-colors disabled:opacity-60"
          >
            <IconMapPin size={14} /> {isLocating ? "Finding you…" : "Share my current location"}
          </button>
        )}
        <p className="text-xs text-gl-text-secondary mt-1">
          Only share this while you&apos;re at the place you want it delivered.
        </p>
        {pinError && <p className="text-xs text-gl-red mt-1">{pinError}</p>}
      </div>
      {errors.form && <p className="text-xs text-gl-red mt-1">{errors.form}</p>}
    </div>
  );
}
