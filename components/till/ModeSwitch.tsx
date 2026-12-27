"use client";

import { useHasBoth } from "@/lib/hooks/useHasBoth";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

// One tap between the walk-in shop and online selling, each with its own sales book
// (ROADMAP.md §16 phase 7-B40). Owner's screens only.
export function ModeSwitch() {
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  const setSellerType = useSellerIdentityStore((s) => s.setSellerType);
  const hasBoth = useHasBoth();
  // With only one business there is nothing to switch between.
  if (!identity || !hasBoth) return null;
  const inShop = identity.sellerType === "walk_in_shop";

  const options = [
    { shop: true, label: "My shop" },
    { shop: false, label: "Selling online" },
  ];
  return (
    <div role="group" aria-label="Which business" className="grid grid-cols-2 gap-1 bg-gl-bg-muted rounded-lg p-1 mb-2">
      {options.map((o) => (
        <button
          key={o.label}
          onClick={() => o.shop !== inShop && setSellerType(phone, o.shop ? "walk_in_shop" : (identity.onlineType ?? "shop"))}
          aria-pressed={o.shop === inShop}
          className={`rounded-md py-2.5 text-xs font-semibold ${o.shop === inShop ? "bg-gl-brand text-white" : "text-gl-text"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
