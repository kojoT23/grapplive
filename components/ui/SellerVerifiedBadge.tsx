"use client";

import { useMemo } from "react";
import { IconRosetteDiscountCheck } from "@tabler/icons-react";
import { useVerificationStore, verificationFor } from "@/lib/store/useVerificationStore";

// What buyers see of seller verification. Only a seller staff have actually
// verified gets a badge: the product page used to show one next to every seller.
export function SellerVerifiedBadge({ sellerId, compact = false }: { sellerId: string; compact?: boolean }) {
  const requests = useVerificationStore((s) => s.requests);
  const status = useMemo(() => verificationFor(requests, sellerId), [requests, sellerId]);
  if (!status.idVerified) return null;

  if (compact) {
    return <IconRosetteDiscountCheck size={12} className="text-gl-brand" role="img" aria-label="ID verified" />;
  }
  return (
    <div className="flex flex-wrap gap-1.5 mt-1">
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gl-brand-soft-text bg-gl-brand-soft-bg rounded-full px-2 py-0.5">
        <IconRosetteDiscountCheck size={12} aria-hidden="true" /> ID verified
      </span>
      {status.businessVerified && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-gl-green bg-gl-green-soft-bg rounded-full px-2 py-0.5">
          <IconRosetteDiscountCheck size={12} aria-hidden="true" /> Business registered
        </span>
      )}
    </div>
  );
}
