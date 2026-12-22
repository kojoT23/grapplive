"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { SaleComposer } from "@/components/sales/SaleComposer";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { isCorrected, isReplaced, openDayOf } from "@/lib/sales/rules";

// After the owner corrects a sale from a closed day, this records what the sale
// really was. The sale carries a link to the one it replaces.
export default function ReplaceSalePage() {
  const { isChecking } = useRequireAuth("sell");
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { sellerId } = useShopOperator();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const entries = useSalesBookStore((s) => s.entries);
  const days = useSalesBookStore((s) => s.days);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const original = entries.find((e) => e.id === id && e.sellerId === sellerId && e.kind === "sale");
  const ready = original && isCorrected(original, entries) && !isReplaced(original, entries);
  const hasOpenDay = !!openDayOf(days, sellerId);

  return (
    <div className="pb-6">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href="/sales/days" aria-label="Back to past days" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">Record the right sale</h1>
      </div>
      {!ready ? (
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">That sale can&apos;t be found, hasn&apos;t been corrected yet, or already has its replacement.</p>
      ) : !hasOpenDay ? (
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">
          Start today&apos;s sales first.{" "}
          <Link href="/sales" className="font-semibold text-gl-brand">
            Go to the sales book
          </Link>
        </p>
      ) : (
        <>
          <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2">The items from the earlier sale are filled in. Change what was wrong, then save.</p>
          <SaleComposer replaces={original} onSaved={() => router.push("/sales/days")} />
        </>
      )}
    </div>
  );
}
