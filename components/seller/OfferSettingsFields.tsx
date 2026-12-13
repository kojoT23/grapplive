"use client";

// "Allow offers" on the add and edit product forms (ROADMAP.md §16 phase 7y). Buyers can offer
// a lower price; the seller answers. The minimum is optional and private: an offer under it is
// turned away with "too low", and buyers never see the number.
export function OfferSettingsFields({
  allowOffers,
  minOffer,
  onChange,
}: {
  allowOffers: boolean;
  minOffer: string;
  onChange: (allowOffers: boolean, minOffer: string) => void;
}) {
  return (
    <div className="mb-6">
      <label className="flex items-start gap-2.5 min-h-10">
        <input
          type="checkbox"
          checked={allowOffers}
          onChange={(e) => onChange(e.target.checked, e.target.checked ? minOffer : "")}
          className="mt-0.5 w-4 h-4 accent-[var(--color-gl-brand)]"
        />
        <span>
          <span className="block text-xs font-semibold text-gl-text">Allow offers</span>
          <span className="block text-xs text-gl-text-secondary">
            Buyers can offer a lower price in a chat with you. You accept, counter or decline.
          </span>
        </span>
      </label>
      {allowOffers && (
        <label className="block mt-2 ml-6.5">
          <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Lowest price you would take (GHS, optional)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={minOffer}
            onChange={(e) => onChange(true, e.target.value)}
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none bg-white"
            placeholder="Offers below this are turned away"
          />
          <span className="text-xs text-gl-text-secondary mt-1 block">Buyers never see this number.</span>
        </label>
      )}
    </div>
  );
}
