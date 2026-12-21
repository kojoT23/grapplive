"use client";

import { formatMoney } from "@/lib/money";
import Link from "next/link";
import { IconBrandWhatsapp } from "@tabler/icons-react";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useSellerSocials } from "@/lib/hooks/useSellerSocials";
import { groupPayable, type FlatOrderGroup } from "@/lib/mock-data/orders";

function timeLabel(ms: number) {
  return new Date(ms).toLocaleTimeString("en-GH", { hour: "numeric", minute: "2-digit" });
}

// Direct MoMo: the buyer pays the seller themselves, outside GRAPPlive. This is
// where they are told how much and to whom, and where they say they've sent it.
// The seller's MoMo number isn't shared here yet (the prototype keeps it on the
// seller's own device), so the buyer is pointed to the seller on WhatsApp for it.
export function DirectMomoPayCard({ group }: { group: FlatOrderGroup }) {
  const markBuyerPaid = useOrdersStore((s) => s.markBuyerPaid);
  // The seller's current WhatsApp number (their own record); an older product's copy is only
  // the last resort.
  const productCopy = useCatalogStore(
    (s) => s.products.find((p) => p.sellerId === group.sellerId && p.sellerSocials.whatsappNumber)?.sellerSocials
  );
  const whatsappNumber = useSellerSocials(group.sellerId, productCopy).whatsappNumber;
  const amount = formatMoney(groupPayable(group));
  const waText = encodeURIComponent(
    `Hi, I placed order ${group.orderId} for GHS ${amount}. Please send me your MoMo number so I can pay.`
  );

  return (
    <div className="mx-3 md:mx-5 mb-3 border-[1.5px] border-gl-brand rounded-lg p-3 bg-gl-brand-soft-bg">
      <h2 className="text-[12px] font-semibold text-gl-brand-soft-text mb-1">
        {group.buyerMarkedPaidAt ? "Waiting for the seller to confirm" : `Pay ${group.sellerName} by MoMo`}
      </h2>

      {group.buyerMarkedPaidAt ? (
        <p className="text-xs text-gl-text">
          You told {group.sellerName} at {timeLabel(group.buyerMarkedPaidAt)} that you&apos;ve paid GHS {amount}. They&apos;ll
          confirm once they see it, and then start preparing your order.
        </p>
      ) : (
        <>
          <p className="text-xs text-gl-text mb-1">
            Send <span className="font-semibold">GHS {amount}</span> to {group.sellerName}&apos;s MoMo number, then tap
            &ldquo;I&apos;ve paid&rdquo; so they know to look for it.
          </p>
          <p className="text-xs text-gl-text-secondary mb-2.5">
            Only tap it after you&apos;ve sent the money. If you cancel before it&apos;s on its way, the seller refunds you.
          </p>
          <div className="flex gap-2">
            {whatsappNumber && (
              <Link
                href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-gl-border-strong rounded-md py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
              >
                <IconBrandWhatsapp size={14} /> Ask for their number
              </Link>
            )}
            <button
              onClick={() => markBuyerPaid(group.id)}
              className="flex-1 bg-gl-brand text-white rounded-md py-2 text-xs font-semibold active:opacity-80 transition-opacity"
            >
              I&apos;ve paid
            </button>
          </div>
        </>
      )}
    </div>
  );
}
