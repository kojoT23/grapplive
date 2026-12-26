"use client";

import { formatMoney } from "@/lib/money";
import { IconChartBar, IconReceipt, IconHome, IconList, IconShoppingCart } from "@tabler/icons-react";
import { useState } from "react";
import { OfflineTill } from "@/components/system/OfflineTill";
import { TabBar } from "@/components/ui/TabBar";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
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
  const attendantTabs = [
    tabs[1],
    { href: "/sales/receipts", label: "Receipts", icon: IconReceipt },
    { href: "/sales/report", label: "My work", icon: IconChartBar },
  ];
  // Attendants and a shop that starts on another screen get the offline copy too.
  return (
    <>
      <OfflineTill />
      <TabBar tabs={isAttendant ? attendantTabs : tabs} activeHref={active} />
    </>
  );
}

// The receipt as a picture, shared from the shop's own phone. Where the browser can't share a
// picture, WhatsApp opens with the same receipt as text.
function shareReceipt(shop: string, entry: SaleEntry, buyer?: string) {
  const lines = receiptLines(shop, entry, buyer);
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

// Optional, after the sale, so the queue is never held up (7-B37).
function SentBy({ entry }: { entry: SaleEntry }) {
  const customers = useSalesBookStore((s) => s.customers);
  const setReferrer = useSalesBookStore((s) => s.setReferrer);
  const others = customers.filter((c) => c.sellerId === entry.sellerId && c.id !== entry.customerId);
  if (others.length === 0) return null;
  if (entry.referredBy) return <p className="mb-1.5">Sent by {customers.find((c) => c.id === entry.referredBy)?.name}</p>;
  return (
    <select value="" onChange={(e) => setReferrer(entry.id, e.target.value)} aria-label="Sent by" className="w-full border border-gl-border-strong rounded-lg px-2 py-2 mb-1.5 text-xs text-gl-text bg-white">
      <option value="">Sent by a customer? (optional)</option>
      {others.map((c) => (
        <option key={c.id} value={c.id}>{c.name}</option>
      ))}
    </select>
  );
}

// The receipt itself, shown as soon as a sale is saved. Sending it is one tap.
export function ReceiptCard({ entry, shop, onClose }: { entry: SaleEntry; shop: string; onClose: () => void }) {
  const customer = useSalesBookStore((s) => s.customers.find((c) => c.id === entry.customerId)?.name);
  const lines = receiptLines(shop, entry, customer ?? entry.buyerName);
  return (
    <div role="status" className="border border-gl-border-strong rounded-lg px-3 py-2.5 my-2 text-xs text-gl-text">
      <p className="font-semibold text-gl-green mb-1">Saved GHS {formatMoney(entry.totalGHS)}</p>
      <div className="border-y border-dashed border-gl-border-strong py-1.5 mb-1.5">
        {lines.map((line, i) => (
          <p key={i} className={i === 0 || line.startsWith("Total") ? "font-semibold" : ""}>{line}</p>
        ))}
      </div>
      <SentBy entry={entry} />
      <div className="flex items-center justify-between gap-2">
        <ReceiptButton entry={entry} shop={shop} />
        <button onClick={onClose} className="font-semibold text-gl-text-secondary py-1">Close</button>
      </div>
    </div>
  );
}

export function ReceiptButton({ entry, shop }: { entry: SaleEntry; shop: string }) {
  const customer = useSalesBookStore((s) => s.customers.find((c) => c.id === entry.customerId)?.name);
  const nameBuyer = useSalesBookStore((s) => s.nameBuyer);
  const [name, setName] = useState("");
  const known = customer ?? entry.buyerName;
  return (
    <span className="flex items-center gap-2">
      {!known && (
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Buyer (optional)" aria-label="Buyer's name" className="w-36 min-w-0 border border-gl-border-strong rounded-lg px-2 py-1 text-xs text-gl-text bg-white outline-none" />
      )}
      <button
        onClick={() => {
          nameBuyer(entry.id, name);
          shareReceipt(shop, entry, known ?? (name.trim() || undefined));
        }}
        className="text-xs font-semibold text-gl-brand py-1 active:opacity-60"
      >
        Send receipt
      </button>
    </span>
  );
}
