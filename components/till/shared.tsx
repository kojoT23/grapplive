"use client";

import { IconHome, IconList, IconShoppingCart } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { receiptLines } from "@/lib/sales/till";
import type { SaleEntry } from "@/lib/sales/types";

export function useTillShop() {
  const phone = useAppStore((s) => s.phone);
  const identity = useSellerIdentityStore((s) => (phone ? s.identitiesByPhone[phone] : undefined));
  return { walkIn: identity?.sellerType === "walk_in_shop", shopName: identity?.name ?? "My shop" };
}

export function TillTabs({ active }: { active: string }) {
  const { isAttendant } = useShopOperator();
  const tabs = [
    { href: "/dashboard", label: "Home", icon: IconHome },
    { href: "/sales/sell", label: "Sell", icon: IconShoppingCart },
    { href: "/sales/items", label: "Items", icon: IconList },
  ];
  return <TabBar tabs={isAttendant ? [tabs[1]] : tabs} activeHref={active} />;
}

// The receipt as a picture, shared from the shop's own phone. Where the browser can't share a
// picture, WhatsApp opens with the same receipt as text.
function shareReceipt(shop: string, entry: SaleEntry) {
  const lines = receiptLines(shop, entry);
  const asText = () => window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 120 + lines.length * 52;
  const c = canvas.getContext("2d");
  if (!c) return asText();
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#1a1a1a";
  lines.forEach((line, i) => {
    c.font = `${i === 0 || line.startsWith("Total") ? "bold 36px" : "30px"} sans-serif`;
    c.fillText(line, 40, 80 + i * 52, 640);
  });
  canvas.toBlob((blob) => {
    const file = blob && new File([blob], "receipt.png", { type: "image/png" });
    if (file && navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(() => {});
    else asText();
  });
}

export function ReceiptButton({ entry, shop }: { entry: SaleEntry; shop: string }) {
  return (
    <button onClick={() => shareReceipt(shop, entry)} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
      Send receipt
    </button>
  );
}
