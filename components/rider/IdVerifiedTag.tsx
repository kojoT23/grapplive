"use client";

import { IconRosetteDiscountCheckFilled } from "@tabler/icons-react";
import { useRiderIdStatus } from "@/lib/hooks/useRiderIdStatus";

// "ID verified" next to a rider's name, once staff have approved their ID. Buyers and
// sellers see this; nobody but staff ever sees the ID photos themselves.
export function IdVerifiedTag({ riderId }: { riderId: string | null | undefined }) {
  const { status } = useRiderIdStatus(riderId ?? undefined);
  if (status !== "approved") return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-gl-green ml-1.5" title="GRAPPlive staff have checked this rider's ID">
      <IconRosetteDiscountCheckFilled size={13} aria-hidden="true" />
      ID verified
    </span>
  );
}
