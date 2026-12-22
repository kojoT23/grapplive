"use client";

import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { SellerTypeCards } from "@/components/seller/SellerTypeCards";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

// Change the answer to "How do you sell?" (ROADMAP.md §16 phase 7-B23). No records are touched.
export default function SellingPage() {
  const { isChecking } = useRequireAuth("sell");
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  const setSellerType = useSellerIdentityStore((s) => s.setSellerType);

  if (isChecking) return null;

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-6">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/back-office" aria-label="Back to Back office" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">How do you sell?</h1>
      </div>
      <p className="text-xs text-gl-text-secondary mb-3">Your choice is saved as soon as you tap it. Your records stay as they are.</p>
      <SellerTypeCards value={identity?.sellerType ?? null} onChange={(type) => phone && setSellerType(phone, type)} />
    </div>
  );
}
