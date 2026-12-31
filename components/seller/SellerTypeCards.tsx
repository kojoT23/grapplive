"use client";

import { IconBasket, IconCheck, IconBuildingStore, IconDeviceMobile, IconUsers } from "@tabler/icons-react";
import { SELLER_TYPES, type SellerType } from "@/lib/seller/onboarding";

const icons: Record<SellerType, typeof IconBasket> = {
  walk_in_shop: IconBuildingStore,
  shop: IconDeviceMobile,
  individual: IconBasket,
  reseller_creator: IconUsers,
};

// The same small card as Storefront, Back office and Promote on the dashboard (phase 7-B23).
// The line explaining a choice shows once it is picked.
export function SellerTypeCards({ value, onChange }: { value: SellerType | null; onChange: (type: SellerType) => void }) {
  // Accounts that picked a choice since dropped (7-B31) are online sellers.
  const current = value && value !== "walk_in_shop" ? "shop" : value;
  const picked = SELLER_TYPES.find((t) => t.value === current);
  return (
    <>
      <div role="radiogroup" aria-label="How do you sell?" className="grid grid-cols-2 gap-2">
        {SELLER_TYPES.map((t) => {
          const Icon = icons[t.value];
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={current === t.value}
              onClick={() => onChange(t.value)}
              className={`border rounded-lg px-2 py-2.5 text-xs font-semibold flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                current === t.value
                  ? "border-2 border-gl-brand bg-gl-brand-soft-bg text-gl-brand-soft-text"
                  : "bg-white border-gl-border-strong text-gl-text active:bg-gl-bg-muted"
              }`}
            >
              {current === t.value ? <IconCheck size={16} aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}
              {t.label}
            </button>
          );
        })}
      </div>
      {picked && <p className="text-xs text-gl-text-secondary mt-1.5">{picked.hint}</p>}
    </>
  );
}
