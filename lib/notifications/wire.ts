import { roundMoney } from "@/lib/money";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { onShop } from "./shop";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useCashLedgerStore, heldTotal } from "@/lib/store/useCashLedgerStore";
import { useRiderStore } from "@/lib/store/useRiderStore";
import { useRiderIdentityStore } from "@/lib/store/useRiderIdentityStore";
import { notifyBuyer, notifyRider, notifySeller, notifyStaff } from "@/lib/store/useNotificationsStore";
import { failureReasonLabels, riderPayFor, type Delivery, type DeliveryHistoryEntry, type DeliveryStatus } from "@/lib/mock-data/deliveries";
import { slotLabel } from "@/lib/mock-data/deliverySlots";
import { groupPayable, paymentMethodLabel, type Order, type OrderGroup, type OrderStatus } from "@/lib/mock-data/orders";
import { CASH_HOLD_LIMIT_GHS, type CashEntry } from "@/lib/mock-data/cash";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { disputeReasonLabels, type Dispute } from "@/lib/mock-data/disputes";
import type { Refund } from "@/lib/mock-data/refunds";
import { useVerificationStore } from "@/lib/store/useVerificationStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { LOW_STOCK_THRESHOLD } from "@/lib/seller/storeTools";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import { verificationKindLabels, type VerificationRequest } from "@/lib/mock-data/verification";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { useRiderPrivateStore } from "@/lib/store/useRiderPrivateStore";
import { PAYOUT_COOL_OFF_HOURS, accessLogLine, type AccessLogEntry, type RiderPrivate } from "@/lib/rider/privateDetails";
import { OFFER_TTL_HOURS, AGREED_TTL_HOURS, type PriceOffer } from "@/lib/offers/rules";

// Who gets told what, in one place. Rather than sprinkling notify() calls
// through every action, this WATCHES the order, delivery, cash and rider stores
// and, whenever something changes, tells the people it concerns:
//   - a new delivery request    -> riders in the pickup area
//   - a rider accepts / sets off / arrives / delivers -> buyer and seller (and rider)
//   - a failed attempt, return, cancellation, reassignment -> everyone affected
//   - cash collected / handed over / disputed / resolved -> rider, seller, staff
//   - a suspension -> the rider
//   - a price offer made, answered, accepted or withdrawn -> the other side (phase 7aa)
// It only reacts to changes made AFTER the stores have loaded from storage, so
// opening the app never replays old history as new notifications.
// (SMS / push / WhatsApp would hang off the same events once there's a backend.)

const ghs = (n: number) => `GHS ${n.toLocaleString("en-GH")}`;
const half = (fee: number) => roundMoney(fee / 2);
const orderHref = (groupId: string) => `/account/orders/${groupId}`;

// ---- deliveries ----

function ridersInArea(area: string, onlineOnly: boolean) {
  const status = useRiderStore.getState();
  return Object.values(useRiderIdentityStore.getState().identitiesByPhone).filter(
    (r) => r.area === area && !status.isSuspended(r.id) && (!onlineOnly || status.isOnline(r.id))
  );
}

function announceToRiders(d: Delivery, titleOverride?: string) {
  const scheduled = d.slot !== undefined;
  // A same-day request is only worth interrupting riders who are online; a
  // scheduled job can be claimed by anyone, so everyone in the area hears.
  // Not riders who already declined it or were just taken off it.
  for (const rider of ridersInArea(d.pickupArea, !scheduled).filter((r) => !d.declinedBy.includes(r.id))) {
    notifyRider(rider.id, {
      kind: "delivery",
      title: titleOverride ?? (scheduled ? "New scheduled job to claim" : "New delivery request"),
      body: `${d.sellerName} → ${d.dropoffArea} · you earn ${ghs(riderPayFor(d))}${d.slot ? ` · ${slotLabel(d.slot)}` : ""}`,
      href: "/rider",
    });
  }
}

function onDeliveryChange(d: Delivery, was: Delivery, entry: DeliveryHistoryEntry, from: DeliveryStatus | null) {
  const buyer = (title: string, body: string) =>
    notifyBuyer(d.customerPhone || undefined, { kind: "delivery", title, body, href: orderHref(d.orderGroupId) });
  const seller = (title: string, body: string) => notifySeller(d.sellerId, { kind: "delivery", title, body });
  const rider = (id: string | null | undefined, title: string, body: string, href?: string) =>
    notifyRider(id, { kind: "delivery", title, body, ...(href ? { href } : {}) });
  const name = d.riderName ?? was.riderName ?? "Your rider";
  const reason = d.failureReason ? failureReasonLabels[d.failureReason] : "";
  const note = entry.note ? ` (${entry.note})` : "";

  switch (entry.status) {
    case "offered":
      if (entry.by === "staff") {
        if (was.status === "offered") {
          announceToRiders(d, "Delivery request (sent again by support)");
        } else {
          rider(was.riderId, "Delivery reassigned", `GRAPPlive support took this delivery off you${note}.`);
          buyer("Finding you another rider", "GRAPPlive support is finding another rider for your order.");
          seller("Finding another rider", `GRAPPlive support is finding another rider${note}.`);
          announceToRiders(d);
        }
      } else if (entry.by === "rider") {
        seller("Rider handed the job back", `${name} can't make it. We're finding another rider.`);
        buyer("Finding you another rider", `${name} can't make it, so we're finding another rider.`);
        announceToRiders(d);
      }
      break;
    case "scheduled":
      buyer("A rider is booked", `${name} will deliver on ${d.slot ? slotLabel(d.slot) : "your delivery day"}.`);
      seller("A rider is booked", `${name} will collect it for ${d.slot ? slotLabel(d.slot) : "its delivery day"}.`);
      break;
    case "heading_to_pickup":
      if (from === "scheduled") {
        buyer("Your rider is on the way", `${name} is heading to the seller for today's delivery.`);
        seller("Rider on the way", `${name} is heading to you to collect today's delivery.`);
      } else {
        buyer("Rider assigned", `${name} accepted your delivery and is heading to the seller.`);
        seller("Rider accepted", `${name} is on the way to collect the order.`);
      }
      break;
    case "at_pickup":
      seller("Your rider has arrived", `${name} is at your shop to collect the order. Give them your pickup code only when you hand over the parcel.`);
      break;
    case "out_for_delivery":
      buyer("Your order is on its way", `${name} has your order and is heading to you.`);
      break;
    case "at_dropoff":
      buyer("Your rider has arrived", "Have your delivery code ready to give them.");
      break;
    case "delivered":
      buyer("Delivered", "Your order has been delivered. Are you happy with it? Tell us, rate what you bought and your rider, or report a problem.");
      seller("Order delivered", "The customer has received the order.");
      rider(
        d.riderId,
        "Delivery complete",
        d.feePaidInCash
          ? `You earned ${ghs(riderPayFor(d))}. You kept ${ghs(d.feeGHS)} from the cash — GRAPPlive's share comes off your next cash-out.`
          : `You earned ${ghs(riderPayFor(d))}.`,
        "/rider/earnings"
      );
      break;
    case "returning":
      buyer("Delivery attempt failed", `${reason}. Your rider is taking the order back to the seller.`);
      seller("Delivery attempt failed", `${reason}. ${name} is bringing the parcel back.`);
      break;
    case "failed":
      buyer("Delivery attempt failed", `${reason || "The rider couldn't collect the order"}. The seller will arrange next steps.`);
      seller("Rider couldn't collect the order", `${reason || "Pickup failed"}. You can request a rider again.`);
      rider(d.riderId, "Half fee paid", `You earned ${ghs(half(riderPayFor(d)))} for this trip.`, "/rider/earnings");
      break;
    case "returned":
      if (entry.by !== "staff") {
        seller("Parcel returned", `${name} says the parcel is back with you. Please confirm you have it.`);
      }
      break;
    case "cancelled":
      if (entry.by === "staff") {
        rider(was.riderId, "Delivery cancelled", `GRAPPlive support cancelled this delivery${note}.`);
        buyer("Delivery cancelled", `GRAPPlive support cancelled the delivery request${note}. The seller will arrange it again.`);
        seller("Delivery cancelled by support", `GRAPPlive support cancelled the delivery${note}.`);
      } else {
        rider(was.riderId, "Delivery cancelled", "The seller cancelled this delivery.");
        buyer("Delivery cancelled", "The seller cancelled the delivery request and will arrange it again.");
      }
      break;
  }
}

function onDeliveries(next: { deliveries: Delivery[]; hasHydrated: boolean }, prev: { deliveries: Delivery[]; hasHydrated: boolean }) {
  if (!prev.hasHydrated || !next.hasHydrated || next.deliveries === prev.deliveries) return;
  const before = new Map(prev.deliveries.map((d) => [d.id, d]));

  for (const d of next.deliveries) {
    const was = before.get(d.id);
    if (!was) {
      announceToRiders(d);
      continue;
    }
    for (let i = was.history.length; i < d.history.length; i++) {
      onDeliveryChange(d, was, d.history[i], d.history[i - 1]?.status ?? null);
    }
    if (was.returnConfirmedAt === undefined && d.returnConfirmedAt !== undefined) {
      notifyRider(d.riderId, {
        kind: "delivery",
        title: "Parcel confirmed back",
        body: `You earned ${ghs(half(riderPayFor(d)))} for this trip.`,
        href: "/rider/earnings",
      });
      if (d.history[d.history.length - 1]?.by === "staff") {
        notifySeller(d.sellerId, {
          kind: "delivery",
          title: "Support confirmed the parcel is back",
          body: "GRAPPlive support confirmed the returned parcel on your behalf.",
        });
      }
    }
    if (!was.rating && d.rating) {
      notifyRider(d.riderId, {
        kind: "account",
        title: `New rating: ${d.rating.stars} star${d.rating.stars > 1 ? "s" : ""}`,
        body: d.rating.comment ? `"${d.rating.comment}"` : "A customer rated your delivery.",
        href: "/rider",
      });
    }
  }
}

// ---- orders ----

const summarize = (items: { itemName: string; quantity: number }[]) =>
  items.map((i) => `${i.itemName} × ${i.quantity}`).join(", ");

function onOrderPlaced(order: Order) {
  for (const g of order.groups) {
    notifySeller(g.sellerId, {
      kind: "order",
      title: "New order",
      body: `${summarize(g.items)} · ${paymentMethodLabel(g.paymentMethod)}${
        g.paymentMethod === "direct_momo" ? " — confirm the payment when you see it" : ""
      }`,
    });
  }
  notifyBuyer(order.buyerPhone, {
    kind: "order",
    title: "Order placed",
    body: `${order.groups.length} order${order.groups.length > 1 ? "s" : ""} sent to ${order.groups
      .map((g) => g.sellerName)
      .join(", ")}.`,
    href: "/account/orders",
  });
}

function onOrderStatusChange(order: Order, group: OrderGroup, from: OrderStatus, to: OrderStatus) {
  const groupId = group.id;
  const sellerId = group.sellerId;
  if (from === "awaiting_confirmation" && (to === "ready_to_pack" || to === "preparing")) {
    notifyBuyer(order.buyerPhone, {
      kind: "order",
      title: "Payment confirmed",
      body: "The seller confirmed your payment and is getting your order ready.",
      href: orderHref(groupId),
    });
  }
  if (to === "cancelled") {
    const label = group.history[group.history.length - 1]?.label ?? "";
    if (label.startsWith("Cancelled by the seller")) {
      notifyBuyer(order.buyerPhone, {
        kind: "order",
        title: "Order cancelled by the seller",
        body: `${label.replace("Cancelled by the seller — ", "Reason: ")}.${
          group.paymentMethod === "cash_on_delivery" ? " Nothing was charged." : " You'll be refunded."
        }`,
        href: orderHref(groupId),
      });
    } else {
      notifySeller(sellerId, {
        kind: "order",
        title: "Order cancelled",
        body: "The buyer cancelled this order. There's nothing to pack.",
      });
    }
  }
  // Older orders with no delivery record are marked delivered by the seller.
  if (to === "delivered" && !useDeliveryStore.getState().deliveries.some((d) => d.orderGroupId === groupId)) {
    notifyBuyer(order.buyerPhone, {
      kind: "order",
      title: "Delivered",
      body: "Your order has been marked as delivered.",
      href: orderHref(groupId),
    });
  }
}

function onOrders(next: { orders: Order[]; hasHydrated: boolean }, prev: { orders: Order[]; hasHydrated: boolean }) {
  if (!prev.hasHydrated || !next.hasHydrated || next.orders === prev.orders) return;
  const before = new Map(prev.orders.map((o) => [o.id, o]));
  for (const order of next.orders) {
    const was = before.get(order.id);
    if (!was) {
      onOrderPlaced(order);
      continue;
    }
    for (const g of order.groups) {
      const wasGroup = was.groups.find((x) => x.id === g.id);
      if (wasGroup && wasGroup.status !== g.status) onOrderStatusChange(order, g, wasGroup.status, g.status);
      if (wasGroup && wasGroup.buyerMarkedPaidAt === undefined && g.buyerMarkedPaidAt !== undefined) {
        notifySeller(g.sellerId, {
          kind: "order",
          title: "Buyer says they've paid",
          body: `${summarize(g.items)} · ${ghs(groupPayable(g))} — check your MoMo and confirm the payment.`,
        });
      }
      // The buyer says they're happy: the seller's payout is released early.
      if (wasGroup && wasGroup.buyerSatisfiedAt === undefined && g.buyerSatisfiedAt !== undefined) {
        notifySeller(g.sellerId, {
          kind: "order",
          title: "The buyer is happy with the order",
          body:
            g.paymentMethod === "instant_confirm"
              ? `${summarize(g.items)} · your money for it has been released early.`
              : `${summarize(g.items)} · the buyer says everything was fine.`,
        });
      }
      // Staff voided a delivered order: tell both sides, with the reason, so a
      // sale that vanishes from a statement is never a mystery.
      if (wasGroup && !wasGroup.voided && g.voided) {
        notifySeller(g.sellerId, {
          kind: "order",
          title: "Order voided by GRAPPlive",
          body: `${summarize(g.items)} · ${g.voided.reason}. It no longer counts toward your sales or payout.`,
        });
        notifyBuyer(order.buyerPhone, {
          kind: "order",
          title: "Order voided by GRAPPlive",
          body: `${summarize(g.items)} · ${g.voided.reason}. If you paid, GRAPPlive will refund you.`,
          href: orderHref(g.id),
        });
      }
    }
  }
}

// ---- cash ----

function onCashChange(e: CashEntry, was: CashEntry | undefined) {
  const amount = ghs(e.amountGHS);
  const rider = (title: string, body: string) =>
    notifyRider(e.riderId, { kind: "cash", title, body, href: "/rider/earnings" });
  const seller = (title: string, body: string) => notifySeller(e.sellerId, { kind: "cash", title, body });

  if (!was) {
    rider("Cash to hand over", `You collected ${amount} for ${e.sellerName}. Hand it over and mark it on the Wallet tab.`);
    return;
  }
  if (was.status === e.status) return;

  if (e.status === "handover_pending") {
    seller("Cash handed over", `${e.riderName} says they handed you ${amount}. Please confirm you received it.`);
  } else if (e.status === "settled") {
    rider("Cash settled", `${e.sellerName} confirmed the ${amount}. You're all clear.${e.staffNote ? ` (${e.staffNote})` : ""}`);
    if (was.status === "disputed") seller("Cash dispute closed", `Support settled the ${amount} from ${e.riderName} as received.`);
  } else if (e.status === "disputed") {
    rider("Cash disputed", `${e.sellerName} says they didn't receive ${amount}. Hand it over again or contact support.`);
    notifyStaff({ kind: "cash", title: "Cash dispute opened", body: `${e.riderName} → ${e.sellerName}, ${amount}.` });
  } else if (e.status === "rider_liable") {
    rider("You're responsible for this cash", `Support found you responsible for ${amount} (${e.sellerName}). Contact support to repay.`);
    seller("Cash dispute resolved", `Support held ${e.riderName} responsible for the ${amount}.`);
  }
}

function onCash(next: { entries: CashEntry[]; hasHydrated: boolean }, prev: { entries: CashEntry[]; hasHydrated: boolean }) {
  if (!prev.hasHydrated || !next.hasHydrated || next.entries === prev.entries) return;
  const before = new Map(prev.entries.map((e) => [e.id, e]));
  for (const e of next.entries) {
    const was = before.get(e.id);
    onCashChange(e, was);
    if (!was) {
      // Crossing the cash limit stops the rider taking new jobs — tell them why.
      const after = heldTotal(next.entries, e.riderId);
      if (after >= CASH_HOLD_LIMIT_GHS && after - e.amountGHS < CASH_HOLD_LIMIT_GHS) {
        notifyRider(e.riderId, {
          kind: "cash",
          title: "Cash limit reached",
          body: `You're holding ${ghs(after)}. Hand some over before you take new jobs.`,
          href: "/rider/earnings",
        });
      }
    }
  }
}

// ---- refunds and disputes ----

function orderLinkFor(groupId: string) {
  return orderHref(groupId);
}

function onRefund(r: Refund, was: Refund | undefined) {
  const amount = ghs(r.amountGHS);
  const who = r.owner === "seller" ? r.sellerName : "GRAPPlive";
  if (!was) {
    notifyBuyer(r.buyerPhone, {
      kind: "order",
      title: "Refund on the way",
      body: `${amount} will be refunded to you by ${who}. ${r.reason}.`,
      href: orderLinkFor(r.orderGroupId),
    });
    if (r.owner === "seller") {
      notifySeller(r.sellerId, {
        kind: "order",
        title: "Refund to send",
        body: `Refund ${amount} to the buyer (${r.reason}). Mark it sent once you've paid it back.`,
      });
    } else {
      notifyStaff({ kind: "order", title: "Refund to process", body: `${amount} owed to a buyer (${r.reason}).` });
    }
    return;
  }
  if (was.status === "pending" && r.status === "paid") {
    notifyBuyer(r.buyerPhone, {
      kind: "order",
      title: "Refund sent",
      body: `${amount} has been refunded to you by ${r.paidBy === "staff" ? "GRAPPlive" : who}.`,
      href: orderLinkFor(r.orderGroupId),
    });
  }
}

function onRefunds(next: { refunds: Refund[]; hasHydrated: boolean }, prev: { refunds: Refund[]; hasHydrated: boolean }) {
  if (!prev.hasHydrated || !next.hasHydrated || next.refunds === prev.refunds) return;
  const before = new Map(prev.refunds.map((r) => [r.id, r]));
  for (const r of next.refunds) onRefund(r, before.get(r.id));
}

function onDispute(d: Dispute, was: Dispute | undefined) {
  const href = orderLinkFor(d.orderGroupId);
  const reason = disputeReasonLabels[d.reason];
  if (!was) {
    notifySeller(d.sellerId, {
      kind: "order",
      title: "A buyer reported a problem",
      body: `${reason}${d.details ? `: ${d.details}` : ""}. You can respond on your Orders page.`,
    });
    notifyStaff({ kind: "order", title: "New dispute", body: `${d.sellerName}: ${reason}${d.details ? ` — ${d.details}` : ""}` });
    return;
  }
  if (!was.sellerResponse && d.sellerResponse) {
    notifyStaff({ kind: "order", title: "Seller responded to a dispute", body: `${d.sellerName}: ${d.sellerResponse.text}` });
  }
  if (was.status === "open" && d.status === "refunded") {
    const amount = ghs(d.resolution?.amountGHS ?? 0);
    notifyBuyer(d.buyerPhone, {
      kind: "order",
      title: "Your report was upheld",
      body: `GRAPPlive decided in your favour: ${amount} will be refunded.${d.resolution?.note ? ` ${d.resolution.note}` : ""}`,
      href,
    });
    notifySeller(d.sellerId, {
      kind: "order",
      title: "Dispute resolved: refund",
      body: `Support refunded the buyer ${amount} (${reason}).${d.resolution?.note ? ` ${d.resolution.note}` : ""}`,
    });
  } else if (was.status === "open" && d.status === "rejected") {
    notifyBuyer(d.buyerPhone, {
      kind: "order",
      title: "Your report was reviewed",
      body: `GRAPPlive decided not to refund this order.${d.resolution?.note ? ` ${d.resolution.note}` : ""}`,
      href,
    });
    notifySeller(d.sellerId, {
      kind: "order",
      title: "Dispute resolved: no refund",
      body: `Support rejected the buyer's report (${reason}).${d.resolution?.note ? ` ${d.resolution.note}` : ""}`,
    });
  }
}

function onDisputes(next: { disputes: Dispute[]; hasHydrated: boolean }, prev: { disputes: Dispute[]; hasHydrated: boolean }) {
  if (!prev.hasHydrated || !next.hasHydrated || next.disputes === prev.disputes) return;
  const before = new Map(prev.disputes.map((d) => [d.id, d]));
  for (const d of next.disputes) onDispute(d, before.get(d.id));
}

// ---- riders ----

function onRiders(
  next: { suspendedByRider: Record<string, boolean>; hasHydrated: boolean },
  prev: { suspendedByRider: Record<string, boolean>; hasHydrated: boolean }
) {
  if (!prev.hasHydrated || !next.hasHydrated || next.suspendedByRider === prev.suspendedByRider) return;
  for (const [id, suspended] of Object.entries(next.suspendedByRider)) {
    if ((prev.suspendedByRider[id] ?? false) === suspended) continue;
    notifyRider(id, {
      kind: "account",
      title: suspended ? "Your account was suspended" : "Your account is active again",
      body: suspended
        ? "You can't go online or take new jobs. Contact GRAPPlive support."
        : "You can go online and take jobs again.",
    });
  }
}

// Starts watching. Returns a function that stops. The app calls this once, at
// startup (components/notifications/NotificationWiring.tsx).
// Stock running out: tell the seller when a product's stock falls to the "running
// low" level, and again when it has sold out, so they can restock in time.
function onCatalog(
  next: { products: CatalogProduct[]; hasHydrated: boolean },
  prev: { products: CatalogProduct[]; hasHydrated: boolean }
) {
  if (!prev.hasHydrated || !next.hasHydrated || next.products === prev.products) return;
  const before = new Map(prev.products.map((p) => [p.id, p]));
  for (const p of next.products) {
    const was = before.get(p.id);
    if (!was || was.stockCount === undefined || p.stockCount === undefined || p.stockCount >= was.stockCount) continue;
    if (p.stockCount === 0) {
      notifySeller(p.sellerId, { kind: "order", title: "Out of stock", body: `${p.name} has sold out.` });
    } else if (p.stockCount <= LOW_STOCK_THRESHOLD && was.stockCount > LOW_STOCK_THRESHOLD) {
      notifySeller(p.sellerId, { kind: "order", title: "Running low", body: `${p.name}: only ${p.stockCount} left.` });
    }
  }
}

// A seller asks to be verified: staff are told there is something to review. When
// staff decide, the seller is told, with the reason if it was turned down.
function onVerification(
  next: { requests: VerificationRequest[]; hasHydrated: boolean },
  prev: { requests: VerificationRequest[]; hasHydrated: boolean }
) {
  if (!prev.hasHydrated || !next.hasHydrated || next.requests === prev.requests) return;
  const before = new Map(prev.requests.map((r) => [r.id, r]));
  for (const r of next.requests) {
    const was = before.get(r.id);
    const label = verificationKindLabels[r.kind];
    if (!was && r.status === "pending") {
      notifyStaff({ kind: "account", title: "Verification to review", body: `${r.sellerName} asked for “${label}”.` });
    } else if (was && was.status === "pending" && r.status === "approved") {
      notifySeller(r.sellerId, {
        kind: "account",
        title: `You're now “${label}”`,
        body: r.kind === "id" ? "Buyers will see the badge, and your payouts are released sooner." : "Your business registration is confirmed.",
      });
    } else if (was && was.status === "pending" && r.status === "rejected") {
      notifySeller(r.sellerId, {
        kind: "account",
        title: `“${label}” wasn't approved`,
        body: `${r.note ?? "Please check your details"}. You can send it again.`,
      });
    }
  }
}

// Price offers (ROADMAP.md §16 phase 7aa). Whoever has to act next is told: the seller when an
// offer arrives, the buyer when the seller accepts, counters or declines, and the seller again
// when the buyer accepts a counter or withdraws. Running out of time makes no alert (nothing
// changes in the store when the clock runs out; that needs a server timer).
const offerGhs = (n: number) => `GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;

function onOffer(o: PriceOffer, was: PriceOffer | undefined) {
  const product = useCatalogStore.getState().products.find((p) => p.id === o.productId);
  const item = product?.name ?? "a product";
  const shop = product?.sellerName ?? "The seller";
  const buyerLabel = `Buyer ···${o.buyerPhone.slice(-4)}`;
  const toSeller = (title: string, body: string) => notifySeller(o.sellerId, { kind: "offer", title, body, href: "/offers" });
  const toBuyer = (title: string, body: string) =>
    notifyBuyer(o.buyerPhone, { kind: "offer", title, body, href: `/product/${o.productId}/offer` });

  if (!was) {
    toSeller("New price offer", `${buyerLabel} offered ${offerGhs(o.offeredGHS)} for ${item} (listed ${offerGhs(o.listPriceGHS)}). Answer within ${OFFER_TTL_HOURS} hours.`);
    return;
  }
  if (o.status === was.status) return;

  if (was.status === "pending" && o.status === "accepted") {
    toBuyer("Your offer was accepted", `${shop} accepted ${offerGhs(o.agreedGHS ?? o.offeredGHS)} for ${item}. Check out within ${AGREED_TTL_HOURS} hours to get this price.`);
  } else if (was.status === "pending" && o.status === "countered") {
    toBuyer("You have a counter-offer", `${shop} would do ${offerGhs(o.counterGHS ?? o.offeredGHS)} for ${item}. Answer within ${OFFER_TTL_HOURS} hours.`);
  } else if (was.status === "pending" && o.status === "declined") {
    toBuyer("Your offer wasn't accepted", `${shop} couldn't do ${offerGhs(o.offeredGHS)} for ${item}. You can try a higher offer.`);
  } else if (was.status === "countered" && o.status === "accepted") {
    toSeller("Your counter-offer was accepted", `${buyerLabel} accepted ${offerGhs(o.agreedGHS ?? 0)} for ${item}. They have ${AGREED_TTL_HOURS} hours to buy.`);
  } else if ((was.status === "pending" || was.status === "countered") && o.status === "withdrawn") {
    toSeller("Offer withdrawn", `${buyerLabel} withdrew their offer on ${item}.`);
  }
}

function onOffers(
  next: { offers: PriceOffer[]; hasHydrated: boolean },
  prev: { offers: PriceOffer[]; hasHydrated: boolean }
) {
  if (!prev.hasHydrated || !next.hasHydrated || next.offers === prev.offers) return;
  const before = new Map(prev.offers.map((o) => [o.id, o]));
  for (const o of next.offers) onOffer(o, before.get(o.id));
}

// ---- rider payout number ----

// A changed payout number is the thing to be told about straight away: if it was not the rider,
// they have a day to stop it. The alert never shows the number itself.
type PrivateSlice = { records: Record<string, RiderPrivate>; accessLog: AccessLogEntry[]; hasHydrated: boolean };

function onRiderPrivate(next: PrivateSlice, prev: PrivateSlice) {
  if (!prev.hasHydrated || !next.hasHydrated) return;
  // Staff opened a guarantor's details: the rider is told, with the reason.
  if (next.accessLog !== prev.accessLog) {
    const seen = new Set(prev.accessLog.map((e) => e.id));
    for (const e of next.accessLog) {
      if (!seen.has(e.id)) notifyRider(e.riderId, { kind: "cash", title: "Your guarantor's details were opened", body: accessLogLine(e), href: "/rider/profile" });
    }
  }
  if (next.records === prev.records) return;
  for (const [riderId, record] of Object.entries(next.records)) {
    if (record.payoutChangedAt && record.payoutChangedAt !== prev.records[riderId]?.payoutChangedAt) {
      notifyRider(riderId, {
        kind: "cash",
        title: "Payout number changed",
        body: `Your Mobile Money payout number was changed. Cash-outs open again in ${PAYOUT_COOL_OFF_HOURS} hours. If this wasn't you, contact GRAPPlive support now.`,
        href: "/rider/profile",
      });
    }
  }
}

export function startNotificationWiring(): () => void {
  const stops = [
    useSalesBookStore.subscribe(onShop),
    useDeliveryStore.subscribe(onDeliveries),
    useOrdersStore.subscribe(onOrders),
    useCashLedgerStore.subscribe(onCash),
    useRiderStore.subscribe(onRiders),
    useRefundsStore.subscribe(onRefunds),
    useDisputesStore.subscribe(onDisputes),
    useVerificationStore.subscribe(onVerification),
    useCatalogStore.subscribe(onCatalog),
    useOffersStore.subscribe(onOffers),
    useRiderPrivateStore.subscribe(onRiderPrivate),
  ];
  return () => stops.forEach((stop) => stop());
}
