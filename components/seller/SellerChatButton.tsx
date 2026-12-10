"use client";

import Link from "next/link";
import { IconBrandWhatsapp } from "@tabler/icons-react";
import type { SellerSocials } from "@/lib/mock-data/catalog";
import { useSellerSocials } from "@/lib/hooks/useSellerSocials";

// The "Chat" button on a seller's shop page. The number is the seller's current one (see
// lib/seller/contact.ts), not whatever their first product happened to carry.
export function SellerChatButton({ sellerId, productCopy }: { sellerId: string; productCopy?: SellerSocials }) {
  const whatsappNumber = useSellerSocials(sellerId, productCopy).whatsappNumber;
  if (!whatsappNumber) return null;

  return (
    <Link
      href={`https://wa.me/${whatsappNumber}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-1.5 flex-1 border border-gl-border rounded-lg text-xs font-semibold text-gl-text active:bg-gl-bg-muted transition-colors"
    >
      <IconBrandWhatsapp size={14} className="text-[#25D366]" />
      Chat
    </Link>
  );
}
