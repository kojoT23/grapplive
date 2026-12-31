"use client";

import Link from "next/link";
import { useSaleSyncStore } from "@/lib/sync/saleSync";

export function ListingSignIn() {
  const token = useSaleSyncStore((s) => s.token);
  return (
    <p className="mx-3 md:mx-5 mb-2 text-xs text-gl-text-secondary">
      {token ? "Your live listings are shared online (test)." : <><Link href="/auth/signup" className="underline">Log in again</Link> to show your listings on other phones.</>}
    </p>
  );
}
