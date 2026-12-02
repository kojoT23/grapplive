"use client";

import { useEffect } from "react";
import { useReferralStore } from "@/lib/store/useReferralStore";

// Put on a shop's pages: when the link carried ?ref=instagram (or whatsapp, tiktok...),
// remember it on this device so an order from this shop can be credited to it.
export function ReferralCapture({ sellerId }: { sellerId: string }) {
  const noteReferral = useReferralStore((s) => s.noteReferral);
  useEffect(() => {
    noteReferral(sellerId, new URLSearchParams(window.location.search).get("ref"));
  }, [sellerId, noteReferral]);
  return null;
}
