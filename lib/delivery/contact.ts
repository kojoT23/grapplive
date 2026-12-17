import { ACTIVE_DELIVERY_STATUSES, type Delivery, type DeliveryStatus } from "@/lib/mock-data/deliveries";
import { GRAPPSTORE_SELLER_ID } from "@/lib/mock-data/notifications";
import { notifyBuyer, notifySeller } from "@/lib/store/useNotificationsStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";

// How a rider reaches the seller or the buyer during a delivery (ROADMAP.md §16 phase 7-B12).
//
// Calling is an ordinary phone call (a masked number needs the backend). "Message" is NOT chat
// (real, order-pinned chat waits for the backend and is part of §17): it is a short list of
// fixed quick updates, each sent to the other person as a notification. Because the words are
// fixed, a delivery code, a phone number or an insult can never be typed into one, and a rider
// never has to type while riding. Only the rider on the job can send one, only while the job is
// active, and the same update cannot be sent twice within a minute.

export type ContactTarget = "seller" | "buyer";

// Before pickup (and when bringing a parcel back) the rider talks to the seller; after pickup, the buyer.
export function contactTarget(status: DeliveryStatus): ContactTarget {
  return status === "out_for_delivery" || status === "at_dropoff" ? "buyer" : "seller";
}

export type QuickUpdate = { id: string; text: string };

const SELLER_UPDATES: QuickUpdate[] = [
  { id: "s_otw", text: "I'm on my way to you" },
  { id: "s_here", text: "I've arrived at your shop" },
  { id: "s_late", text: "I'm running about 10 minutes late" },
  { id: "s_ready", text: "Please have the parcel ready" },
];

const BUYER_UPDATES: QuickUpdate[] = [
  { id: "b_otw", text: "I'm on my way to you" },
  { id: "b_outside", text: "I'm outside" },
  { id: "b_late", text: "I'm running about 10 minutes late" },
  { id: "b_gate", text: "Please come to the gate" },
  // Never "share your PIN": the code is handed over in person, not sent in any message.
  { id: "b_code", text: "Please have your delivery code ready" },
];

const RETURNING_UPDATE: QuickUpdate = { id: "s_return", text: "I'm bringing the parcel back to you" };

export function quickUpdatesFor(status: DeliveryStatus): QuickUpdate[] {
  if (contactTarget(status) === "buyer") return BUYER_UPDATES;
  return status === "returning" ? [RETURNING_UPDATE, ...SELLER_UPDATES] : SELLER_UPDATES;
}

// The seller's sign-in number, if this seller has one on file. GrappStore (the official shop) has
// none: its pickups are handled by staff.
export function sellerPhoneFor(sellerId: string): string | null {
  if (sellerId === GRAPPSTORE_SELLER_ID) return null;
  const identities = Object.values(useSellerIdentityStore.getState().identitiesByPhone);
  return identities.find((i) => i.id === sellerId)?.phone ?? null;
}

// The number to call for this job right now, or null when there is none.
export function contactPhone(d: Delivery): string | null {
  return contactTarget(d.status) === "buyer" ? d.customerPhone || null : sellerPhoneFor(d.sellerId);
}

export type SendUpdateResult = "ok" | "forbidden" | "unknown" | "too_soon" | "no_recipient";

const lastSent = new Map<string, number>();
export const QUICK_UPDATE_GAP_MS = 60_000;

export function sendQuickUpdate(d: Delivery, riderId: string, updateId: string, nowMs: number = Date.now()): SendUpdateResult {
  if (d.riderId !== riderId || !ACTIVE_DELIVERY_STATUSES.includes(d.status)) return "forbidden";
  const update = quickUpdatesFor(d.status).find((u) => u.id === updateId);
  if (!update) return "unknown";
  const key = `${d.id}:${updateId}`;
  const before = lastSent.get(key);
  if (before !== undefined && nowMs - before < QUICK_UPDATE_GAP_MS) return "too_soon";

  const who = d.riderName ?? "Your rider";
  const message = { kind: "delivery" as const, title: "Rider update", body: `${who}: ${update.text}.` };
  if (contactTarget(d.status) === "buyer") {
    if (!d.customerPhone) return "no_recipient";
    notifyBuyer(d.customerPhone, { ...message, href: `/account/orders/${d.orderGroupId}` });
  } else {
    notifySeller(d.sellerId, message);
  }
  lastSent.set(key, nowMs);
  return "ok";
}

// For tests: forget what was sent.
export function resetQuickUpdateMemory() {
  lastSent.clear();
}
