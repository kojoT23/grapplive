"use client";

import { useMemo } from "react";
import { useRiderIdStore, latestFor, riderIdStatusFor } from "@/lib/store/useRiderIdStore";
import type { RiderIdStatus, RiderIdSubmission } from "@/lib/mock-data/riderId";

// A rider's ID check: where it stands, and their latest application (for the reason it was
// turned down, or what they sent).
export function useRiderIdStatus(riderId: string | undefined): { status: RiderIdStatus; latest?: RiderIdSubmission; hydrated: boolean } {
  const submissions = useRiderIdStore((s) => s.submissions);
  const hydrated = useRiderIdStore((s) => s.hasHydrated);
  return useMemo(
    () => (riderId ? { status: riderIdStatusFor(submissions, riderId), latest: latestFor(submissions, riderId), hydrated } : { status: "none" as const, hydrated }),
    [submissions, riderId, hydrated]
  );
}
