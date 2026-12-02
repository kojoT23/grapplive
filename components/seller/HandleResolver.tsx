"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { handleOwners } from "@/lib/seller/shopHandle";
import { resolveHandle } from "@/lib/seller/handle";
import { normalizeRef } from "@/lib/seller/referral";

// For a /s/<handle> link the server couldn't place (a seller who signed up on this
// device): look the handle up here, current or old, and go to that shop, keeping the
// source tag. Until there is a backend this only works on the device they signed up on.
export function HandleResolver({ handle, source: rawSource }: { handle: string; source?: string }) {
  const router = useRouter();
  const hydrated = useSellerIdentityStore((s) => s.hasHydrated);
  const identities = useSellerIdentityStore((s) => s.identitiesByPhone);

  const match = hydrated ? resolveHandle(handle, handleOwners(Object.values(identities))) : null;
  const tag = normalizeRef(rawSource);
  const target = match ? `/seller/${match.sellerId}${tag ? `?ref=${tag}` : ""}` : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (!hydrated || target) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Opening the shop…</div>
      </div>
    );
  }
  return (
    <div className="px-3 md:px-5 pt-6 text-center">
      <h1 className="text-[14px] font-semibold text-gl-text mb-1">We can&apos;t find that shop</h1>
      <p className="text-xs text-gl-text-secondary mb-4">The link may be mistyped, or the shop&apos;s page isn&apos;t available yet.</p>
      <Link href="/home" className="inline-block bg-gl-brand text-white rounded-lg px-5 py-2.5 text-xs font-semibold active:opacity-80">
        Go to GRAPPlive
      </Link>
    </div>
  );
}
