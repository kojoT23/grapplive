"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconDiscountCheckFilled, IconPhoneCall } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentRider } from "@/lib/hooks/useCurrentRider";
import { useAppStore } from "@/lib/store/useAppStore";
import { riderTabs } from "@/lib/nav/rider-tabs";
import { riderVehicles } from "@/lib/store/useRiderIdentityStore";
import { useRiderIdStatus } from "@/lib/hooks/useRiderIdStatus";
import { riderIdStatusLabels } from "@/lib/mock-data/riderId";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { percentText, riderRecord } from "@/lib/delivery/riderRecord";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gl-bg-muted px-2 py-2 text-center">
      <div className="text-xs text-gl-text-secondary">{label}</div>
      <div className="text-[15px] font-bold text-gl-text">{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-2.5 border-b border-gl-bg-muted last:border-b-0">
      <span className="text-xs text-gl-text-secondary">{label}</span>
      <span className="text-[12px] text-gl-text">{value}</span>
    </div>
  );
}

export default function RiderProfilePage() {
  const router = useRouter();
  const { isChecking } = useRequireAuth("deliver");
  const { rider, hasHydrated } = useCurrentRider();
  const { status: idStatus } = useRiderIdStatus(rider?.id);
  const addRole = useAppStore((s) => s.addRole);
  const logout = useAppStore((s) => s.logout);
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const deliveriesHydrated = useDeliveryStore((s) => s.hasHydrated);

  if (isChecking || !hasHydrated || !deliveriesHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const record = rider ? riderRecord(deliveries, rider.id) : null;

  const handleSwitchToShop = () => {
    addRole("shop"); // adopts the shop mode if not held yet, and switches to it
    router.push("/home");
  };

  const handleLogout = () => {
    logout();
    router.push("/auth/signup");
  };

  return (
    <div className="pb-16">
      <div className="px-3 md:px-5 pt-3.5 pb-3 flex items-center gap-2">
        <Link href="/rider" aria-label="Back to jobs" className="active:opacity-60">
          <IconArrowLeft size={18} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Account &amp; Profile</h1>
      </div>

      {rider && record && (
        <>
          <div className="mx-3 md:mx-5 mb-3 flex items-center gap-3">
            <div
              aria-hidden="true"
              className="h-14 w-14 shrink-0 rounded-full bg-gl-brand-soft-bg text-gl-brand-soft-text flex items-center justify-center text-[20px] font-bold"
            >
              {rider.name.trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-[16px] font-bold text-gl-text truncate">{rider.name}</div>
              {idStatus === "approved" ? (
                <div className="flex items-center gap-1 text-xs font-semibold text-gl-green">
                  GRAPP Verified Rider <IconDiscountCheckFilled size={14} aria-hidden="true" />
                </div>
              ) : (
                <div className="text-xs text-gl-text-secondary">ID check: {riderIdStatusLabels[idStatus]}</div>
              )}
            </div>
          </div>

          <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-gl-border bg-white p-3 shadow-sm">
            <div className="text-[13px] font-semibold text-gl-text">Your delivery record</div>
            <div className="text-xs text-gl-text-secondary mb-2">Counted from your own deliveries. A percentage shows after 3 trips.</div>
            <div className="grid grid-cols-4 gap-1.5">
              <Stat label="On-time" value={percentText(record.onTime)} />
              <Stat
                label="Rating"
                value={rider.rating === null ? "—" : `${rider.rating.toFixed(1)} ★`}
              />
              <Stat label="Accepted" value={percentText(record.acceptance)} />
              <Stat label="Handed back" value={String(record.handedBack)} />
            </div>
            <div className="text-xs text-gl-text-muted mt-2">
              On-time means finished within the estimated time shown to the buyer.
              {rider.ratingCount ? ` Rating is from ${rider.ratingCount} ${rider.ratingCount === 1 ? "buyer" : "buyers"}.` : ""}
            </div>
          </div>

          <div className="mx-3 md:mx-5 mb-3 rounded-2xl border border-dashed border-gl-border-strong p-3">
            <div className="text-[13px] font-semibold text-gl-text">Daily bonus quest · Soon</div>
            <div className="text-xs text-gl-text-secondary">Bonuses will be announced with their amounts before they start.</div>
          </div>
        </>
      )}

      {rider && (
        <div className="mx-3 md:mx-5 mb-3 border border-gl-border rounded-2xl px-3">
          <Row label="Phone" value={rider.phone} />
          <Row
            label="Vehicle"
            value={riderVehicles.find((v) => v.value === rider.vehicle)?.label ?? rider.vehicle}
          />
          <Row label="Area" value={rider.area} />
          <Link href="/rider/verify" className="flex justify-between items-center py-2.5 active:opacity-60">
            <span className="text-xs text-gl-text-secondary">Vehicle &amp; ID check</span>
            <span className={`text-[12px] font-semibold ${idStatus === "approved" ? "text-gl-green" : "text-gl-brand"}`}>
              {riderIdStatusLabels[idStatus]}
              {idStatus === "approved" ? "" : " ›"}
            </span>
          </Link>
          <div className="flex justify-between items-center py-2.5 border-t border-gl-bg-muted">
            <span className="text-xs text-gl-text-secondary">App settings &amp; language</span>
            <span className="text-[12px] text-gl-text-muted">Soon</span>
          </div>
        </div>
      )}

      <div className="mx-3 md:mx-5 mb-3 rounded-2xl bg-gl-brand-soft-bg p-3">
        <div className="text-[13px] font-semibold text-gl-brand-soft-text">In an emergency</div>
        <a
          href="tel:112"
          className="mt-2 flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-gl-brand text-white text-[13px] font-semibold active:opacity-90"
        >
          <IconPhoneCall size={16} aria-hidden="true" /> Call 112
        </a>
        <div className="text-xs text-gl-text-secondary mt-2">One-tap SOS to GRAPPlive dispatch is coming (needs the backend).</div>
      </div>

      <div className="mx-3 md:mx-5 flex flex-col gap-2">
        <button
          onClick={handleSwitchToShop}
          className="w-full border border-gl-border-strong text-gl-text text-[12px] font-semibold py-2.5 rounded-lg active:bg-gl-bg-muted transition-colors"
        >
          Switch to shopping
        </button>
        <button
          onClick={handleLogout}
          className="w-full text-gl-red text-[12px] font-semibold py-2.5 active:opacity-60 transition-opacity"
        >
          Log out
        </button>
      </div>

      <TabBar tabs={riderTabs} activeHref="/rider/profile" />
    </div>
  );
}
