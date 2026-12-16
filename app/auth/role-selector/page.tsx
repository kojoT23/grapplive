"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import {
  useRiderIdentityStore,
  riderVehicles,
  type RiderVehicle,
} from "@/lib/store/useRiderIdentityStore";
import { serviceAreas } from "@/lib/mock-data/serviceAreas";
import { VehiclePayoutFields, type VehiclePayoutValues } from "@/components/rider/VehiclePayoutFields";
import { normalizeGhPhone, payoutProblem, plateProblem } from "@/lib/rider/privateDetails";
import { useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { SELLER_TYPES, commissionNote, type SellerType } from "@/lib/seller/onboarding";
import { IconShoppingBag, IconBuildingStore, IconMotorbike, IconCircleCheck, IconCircle, IconBike, IconCar, IconCheck } from "@tabler/icons-react";

export default function RoleSelectorPage() {
  const router = useRouter();
  const phone = useAppStore((s) => s.phone);
  const roles = useAppStore((s) => s.roles);
  const activeRole = useAppStore((s) => s.activeRole);
  const addRole = useAppStore((s) => s.addRole);

  const identitiesByPhone = useSellerIdentityStore((s) => s.identitiesByPhone);
  const getOrCreateSellerId = useSellerIdentityStore((s) => s.getOrCreateSellerId);

  // ROADMAP.md §1.1: picking "Sell" used to just set activeRole and route
  // straight to /dashboard — no seller identity ever got created, so
  // every seller page fell back to a hardcoded id regardless of who
  // signed up. A phone that's never picked "Sell" before needs one piece
  // of information a plain phone number can't supply: a shop name. This
  // prompt only appears for a genuinely new seller identity — anyone
  // whose phone already has one (including the demo seller) skips
  // straight through exactly as before.
  const [showShopNamePrompt, setShowShopNamePrompt] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopNameError, setShopNameError] = useState("");
  const [sellerType, setSellerType] = useState<SellerType | null>(null);
  const [sellerTypeError, setSellerTypeError] = useState("");
  const pricing = usePricingStore((s) => s.pricing);

  const isNewSeller = activeRole === "sell" && !identitiesByPhone[phone];

  // Same idea for riders: a phone that has never picked "Deliver" needs a
  // name, a vehicle and an area before it has a rider identity (the rider
  // app is keyed by that identity). A phone that already has one skips
  // straight to /rider.
  const riderIdentitiesByPhone = useRiderIdentityStore((s) => s.identitiesByPhone);
  const getOrCreateRiderId = useRiderIdentityStore((s) => s.getOrCreateRiderId);
  const [showRiderPrompt, setShowRiderPrompt] = useState(false);
  const [riderName, setRiderName] = useState("");
  const [riderVehicle, setRiderVehicle] = useState<RiderVehicle>("motorbike");
  const [riderArea, setRiderArea] = useState(serviceAreas[0].name);
  const [riderNameError, setRiderNameError] = useState("");
  const saveVehicleAndPayout = useRiderPrivateStore((s) => s.saveVehicleAndPayout);
  // The payout number starts as the number they signed in with; they can change it.
  const [riderPrivate, setRiderPrivate] = useState<VehiclePayoutValues>({
    plate: "",
    network: "",
    number: normalizeGhPhone(phone ?? "") ?? "",
    confirm: "",
  });
  const [riderDetailsError, setRiderDetailsError] = useState("");

  const isNewRider = activeRole === "deliver" && !riderIdentitiesByPhone[phone];

  const goToDashboard = (name: string, type?: SellerType) => {
    getOrCreateSellerId(phone, name, type);
    router.push("/dashboard");
  };

  const handleContinue = () => {
    if (activeRole === "deliver") {
      if (isNewRider) {
        setShowRiderPrompt(true);
        return;
      }
      router.push("/rider");
      return;
    }
    if (activeRole === "sell") {
      if (isNewSeller) {
        setShowShopNamePrompt(true);
        return;
      }
      goToDashboard("");
      return;
    }
    router.push("/home");
  };

  const handleCreateShop = () => {
    if (!shopName.trim()) {
      setShopNameError("Enter a name for your shop");
      return;
    }
    if (!sellerType) {
      setSellerTypeError("Choose the one that fits you best");
      return;
    }
    goToDashboard(shopName, sellerType);
  };

  const handleCreateRider = () => {
    if (!riderName.trim()) {
      setRiderNameError("Enter your name");
      return;
    }
    const problem = plateProblem(riderVehicle, riderPrivate.plate) ?? payoutProblem(riderPrivate.network, riderPrivate.number);
    if (problem) {
      setRiderDetailsError(problem);
      return;
    }
    const riderId = getOrCreateRiderId(phone, { name: riderName, vehicle: riderVehicle, area: riderArea });
    if (riderPrivate.network !== "") {
      saveVehicleAndPayout(riderId, { vehicle: riderVehicle, plate: riderPrivate.plate, network: riderPrivate.network, number: riderPrivate.number });
    }
    // A new rider cannot go online until staff approve their ID, so the next step is the ID check.
    router.push("/rider/verify");
  };

  if (showRiderPrompt) {
    const vehicleIcons: Record<RiderVehicle, typeof IconMotorbike> = { motorbike: IconMotorbike, bicycle: IconBike, car: IconCar };
    const chip = (selected: boolean) =>
      `flex items-center justify-center gap-1.5 min-h-[44px] border rounded-xl px-2 text-xs font-semibold transition-colors active:scale-[0.98] ${
        selected ? "border-gl-brand border-[1.5px] bg-gl-brand-soft-bg text-gl-brand-soft-text" : "border-gl-border-strong text-gl-text"
      }`;
    return (
      <div className="px-5 pt-7 pb-5">
        <h2 className="text-[16px] font-semibold text-gl-text mb-1">Set up your rider profile</h2>
        <p className="text-xs text-gl-text-secondary mb-4">
          Sellers and buyers will see your name on deliveries.
        </p>
        <label htmlFor="rider-name" className="block text-xs font-semibold text-gl-text mb-1">
          Your name
        </label>
        <input
          id="rider-name"
          type="text"
          value={riderName}
          onChange={(e) => {
            setRiderName(e.target.value);
            setRiderNameError("");
          }}
          placeholder="e.g. Kwame Mensah"
          className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text outline-none mb-1 transition-colors focus:border-gl-brand"
          autoFocus
        />
        {riderNameError && <p className="text-xs text-gl-red mb-2">{riderNameError}</p>}

        <div className="text-xs font-semibold text-gl-text mt-3 mb-1.5">Vehicle</div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {riderVehicles.map((v) => {
            const Icon = vehicleIcons[v.value];
            return (
              <button key={v.value} aria-pressed={riderVehicle === v.value} onClick={() => setRiderVehicle(v.value)} className={chip(riderVehicle === v.value)}>
                <Icon size={16} aria-hidden="true" /> {v.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs font-semibold text-gl-text mb-1.5">Area you deliver in</div>
        <div className="grid grid-cols-2 gap-2 mb-5">
          {serviceAreas.map((a) => (
            <button key={a.name} aria-pressed={riderArea === a.name} onClick={() => setRiderArea(a.name)} className={chip(riderArea === a.name)}>
              {riderArea === a.name && <IconCheck size={14} aria-hidden="true" />} {a.name}
            </button>
          ))}
        </div>

        <VehiclePayoutFields
          vehicle={riderVehicle}
          values={riderPrivate}
          onChange={(next) => {
            setRiderPrivate(next);
            setRiderDetailsError("");
          }}
          idPrefix="setup"
        />
        {riderDetailsError && (
          <p className="text-xs text-gl-red mb-3" role="alert">
            {riderDetailsError}
          </p>
        )}

        <button
          onClick={handleCreateRider}
          className="w-full bg-gl-brand text-white rounded-xl py-3 text-[13px] font-semibold mb-2.5 transition-transform active:scale-[0.98] active:opacity-90"
        >
          Continue to ID Verification
        </button>
        <button
          onClick={() => setShowRiderPrompt(false)}
          className="w-full text-gl-text-secondary text-xs font-medium py-2 active:opacity-60 transition-opacity"
        >
          Back
        </button>
      </div>
    );
  }

  if (showShopNamePrompt) {
    return (
      <div className="px-5 pt-7 pb-5">
        <h2 className="text-[14px] font-semibold text-gl-text mb-1">What&apos;s your shop called?</h2>
        <p className="text-xs text-gl-text-secondary mb-4">
          This is the name buyers will see on your storefront — you can change it anytime.
        </p>
        <label htmlFor="shop-name" className="block text-xs font-semibold text-gl-text mb-1">
          Shop name
        </label>
        <input
          id="shop-name"
          type="text"
          value={shopName}
          onChange={(e) => {
            setShopName(e.target.value);
            setShopNameError("");
          }}
          placeholder="e.g. Adjoa's Fashion House"
          className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[13px] text-gl-text outline-none mb-1 transition-colors focus:border-gl-brand"
          autoFocus
        />
        {shopNameError && <p className="text-xs text-gl-red mb-1">{shopNameError}</p>}

        <fieldset className="mt-3 mb-3">
          <legend className="text-xs font-semibold text-gl-text mb-1.5">What best describes you?</legend>
          <div role="radiogroup" aria-label="What best describes you?" className="flex flex-col gap-2">
            {SELLER_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={sellerType === t.value}
                onClick={() => {
                  setSellerType(t.value);
                  setSellerTypeError("");
                }}
                className={`text-left border rounded-lg px-3 py-2 transition-colors ${
                  sellerType === t.value ? "border-[1.5px] border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"
                }`}
              >
                <div className="text-xs font-semibold text-gl-text">{t.label}</div>
                <div className="text-xs text-gl-text-secondary">{t.hint}</div>
              </button>
            ))}
          </div>
          {sellerTypeError && (
            <p className="text-xs text-gl-red mt-1.5" role="alert">
              {sellerTypeError}
            </p>
          )}
        </fieldset>

        <p className="text-xs text-gl-text bg-gl-green-soft-bg rounded-lg px-3 py-2 mb-4">{commissionNote(pricing)}</p>
        <button
          onClick={handleCreateShop}
          className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-[13px] font-semibold mb-2.5 transition-transform active:scale-[0.98] active:opacity-90"
        >
          Create my shop
        </button>
        <button
          onClick={() => setShowShopNamePrompt(false)}
          className="w-full text-gl-text-secondary text-xs font-medium py-1 active:opacity-60 transition-opacity"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="px-5 pt-6 pb-5">
      <h2 className="text-[14px] font-semibold text-gl-text mb-1">
        How do you want to use GRAPPlive?
      </h2>
      <p className="text-xs text-gl-text-secondary mb-4">
        You can add another role anytime from your profile
      </p>

      <button
        onClick={() => addRole("shop")}
        className={`w-full border rounded-lg p-3 flex items-center gap-3 mb-2.5 transition-all active:scale-[0.98] ${
          activeRole === "shop" ? "border-gl-brand border-[1.5px]" : "border-gl-border"
        }`}
      >
        <div className="w-10 h-10 rounded-lg bg-gl-brand-soft-bg flex items-center justify-center shrink-0">
          <IconShoppingBag size={20} className="text-gl-brand-soft-text" />
        </div>
        <div className="flex-1 text-left">
          <div className="text-[12px] font-semibold text-gl-text">Shop</div>
          <div className="text-xs text-gl-text-secondary">Browse, watch live sessions, buy</div>
        </div>
        {activeRole === "shop" ? (
          <IconCircleCheck size={18} className="text-gl-brand" />
        ) : (
          <IconCircle size={18} className="text-gl-bg-placeholder" />
        )}
      </button>

      <button
        onClick={() => addRole("sell")}
        className={`w-full border rounded-lg p-3 flex items-center gap-3 mb-2.5 transition-all active:scale-[0.98] ${
          activeRole === "sell" ? "border-gl-brand border-[1.5px]" : "border-gl-border"
        }`}
      >
        <div className="w-10 h-10 rounded-lg bg-gl-bg-muted flex items-center justify-center shrink-0">
          <IconBuildingStore size={20} className="text-gl-text-secondary" />
        </div>
        <div className="flex-1 text-left">
          <div className="text-[12px] font-semibold text-gl-text">Sell</div>
          <div className="text-xs text-gl-text-secondary">List products, go live, get a dashboard</div>
        </div>
        {activeRole === "sell" ? (
          <IconCircleCheck size={18} className="text-gl-brand" />
        ) : (
          <IconCircle size={18} className="text-gl-bg-placeholder" />
        )}
      </button>

      <button
        onClick={() => addRole("deliver")}
        className={`w-full border rounded-lg p-3 flex items-center gap-3 mb-5 transition-all active:scale-[0.98] ${
          activeRole === "deliver" ? "border-gl-brand border-[1.5px]" : "border-gl-border"
        }`}
      >
        <div className="w-10 h-10 rounded-lg bg-gl-bg-muted flex items-center justify-center shrink-0">
          <IconMotorbike size={20} className="text-gl-text-secondary" />
        </div>
        <div className="flex-1 text-left">
          <div className="text-[12px] font-semibold text-gl-text">Deliver</div>
          <div className="text-xs text-gl-text-secondary">Accept delivery jobs, track your earnings</div>
        </div>
        {activeRole === "deliver" ? (
          <IconCircleCheck size={18} className="text-gl-brand" />
        ) : (
          <IconCircle size={18} className="text-gl-bg-placeholder" />
        )}
      </button>

      <button
        onClick={handleContinue}
        disabled={!activeRole}
        className="w-full bg-gl-brand disabled:opacity-40 text-white rounded-lg py-2.5 text-[13px] font-semibold transition-transform active:scale-[0.98] active:opacity-90"
      >
        Continue
      </button>
    </div>
  );
}
