import { SHOW_SAMPLES } from "@/lib/config/samples";
import { canCancelGroup, cancelRefundGHS } from "@/lib/orders/cancel";
import { roundMoney } from "@/lib/money";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import {
  groupPayable,
  groupTotal,
  type Actor,
  type OrderHistoryEntry,
  initialOrders,
  type Order,
  type OrderGroup,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/mock-data/orders";
import type { DeliveryDetails } from "@/lib/mock-data/deliveryDetails";
import type { DeliverySlot } from "@/lib/mock-data/deliverySlots";
import { useAppStore, isStaffSession } from "@/lib/store/useAppStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useLocationStore } from "@/lib/store/useLocationStore";
import { deliveryFeeFor } from "@/lib/mock-data/deliveryFees";
import { currentPricing } from "@/lib/store/usePricingStore";
import { splitDeliveryFee, commissionFor } from "@/lib/pricing/rules";
import { getSellerJoinedAtSync } from "@/lib/store/useSellerIdentityStore";
import { formatWhen } from "@/lib/utils/formatWhen";
import { isSellerIdVerifiedSync } from "@/lib/store/useVerificationStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { referralFor } from "@/lib/store/useReferralStore";

// What the delivery side tells an order when a delivery moves along. Keeps
// the order's coarse status/history in step with the finer delivery record.
export type DeliveryUpdate = {
  failedAttempt?: "buyer" | "seller";
  status: OrderStatus;
  label: string;
  riderName?: string | null; // null clears it, undefined leaves it
  etaMinutes?: number | null;
  by?: Actor; // who did it; when absent, whoever is signed in on this device
};

export type SatisfiedResult = "ok" | "invalid" | "not_buyer" | "not_delivered" | "voided" | "already";

export type VoidResult = "ok" | "invalid" | "forbidden" | "not_completed" | "already_voided" | "reason_required";

export type CancelResult = "ok" | "invalid" | "not_buyer" | "not_seller" | "not_cancellable";

// An order can only be called off before a rider is requested.
export type NewOrderGroupInput = {
  sellerId: string;
  sellerName: string;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  deliverySlot?: DeliverySlot; // the day the buyer picked, for scheduled delivery
};

type OrdersState = {
  orders: Order[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  placeOrder: (groups: NewOrderGroupInput[], deliveryDetails?: DeliveryDetails) => void;
  confirmPayment: (groupId: string) => void;
  // Direct MoMo: the buyer says they have sent the money. The seller is told and
  // still confirms it themselves (confirmPayment) once they see it.
  markBuyerPaid: (groupId: string) => void;
  // Seller asks for a rider: the order waits as ready_for_pickup. The
  // matching delivery offer is created by requestDeliveryForGroup
  // (lib/delivery/dispatch.ts), which is what callers should use.
  requestDelivery: (groupId: string) => void;
  applyDeliveryUpdate: (groupId: string, update: DeliveryUpdate) => void;
  // The buyer calls off an order that hasn't been dispatched yet. A paid order
  // (anything but cash on delivery) creates a refund owed to the buyer.
  cancelByBuyer: (groupId: string, buyerPhone: string) => CancelResult;
  // The seller (or, for GrappStore, staff) calls off an order they can't or
  // won't fulfil, with a reason. A paid order creates a refund. Only before a
  // rider is requested — cancel the delivery first if one is open.
  cancelBySeller: (groupId: string, sellerId: string, reason: string) => CancelResult;
  markDelivered: (groupId: string) => void;
  // Staff only: cancel out a DELIVERED order that should not count (a fake, test
  // or duplicate order). Needs a reason. Nothing is deleted: the order and its
  // history stay, it is marked voided with who/when/why, it stops counting toward
  // sales, commission and payouts, and a paid order is refunded.
  voidGroup: (groupId: string, reason: string) => VoidResult;
  // The buyer says they're happy with a delivered order. That releases the
  // seller's held payout early (it would otherwise be released when the hold ends).
  confirmSatisfied: (groupId: string, buyerPhone: string) => SatisfiedResult;
};

// Who is signed in on this device, as an actor: the best evidence of who did
// something when the code that did it doesn't know (a rider's tap in the
// delivery flow, say).
function sessionActor(): Actor {
  const { phone, activeRole } = useAppStore.getState();
  const id = phone || undefined;
  if (activeRole === "deliver") return { role: "rider", id };
  if (activeRole === "sell") return { role: "seller", id };
  if (activeRole === "grapplive_staff") return { role: "staff", id };
  if (activeRole === "shop") return { role: "buyer", id };
  return { role: "system" };
}

// A cancelled order puts its items back in stock.
function restock(group: OrderGroup) {
  for (const item of group.items) useCatalogStore.getState().adjustStock(item.productId, item.quantity);
}

// One entry for the order's history: what happened, when, who and (where it
// matters) why. Entries are only ever added to the end.
function entry(status: OrderStatus, label: string, by: Actor, reason?: string): OrderHistoryEntry {
  const at = Date.now();
  return { status, label, timestamp: formatWhen(at), at, by, ...(reason ? { reason } : {}) };
}

// Derives the next order id from whatever's actually persisted, rather than
// a module-level counter — a counter alone would collide with persisted
// orders after a reload, since it resets to its initial value on every load
// while localStorage still has real order ids saved.
function nextOrderId(existingOrders: Order[]): string {
  const maxSuffix = existingOrders.reduce((max, order) => {
    const match = order.id.match(/^o(\d+)$/);
    if (!match) return max;
    return Math.max(max, parseInt(match[1], 10));
  }, 100);
  return `o${maxSuffix + 1}`;
}

// Each payment method gets its own initial status/label — pulled out of the
// old two-way ternary now that there are three real methods. instant_confirm
// and grapplive_fulfilled land on the same status (both are paid and ready
// immediately) but different copy: "confirmed and paid" reads like a seller
// got paid, which isn't true for a GrappStore order that has no seller.
function initialStatusAndLabel(paymentMethod: PaymentMethod): { status: OrderStatus; label: string } {
  switch (paymentMethod) {
    case "grapplive_fulfilled":
      return { status: "ready_to_pack", label: "Order confirmed — GRAPPlive is preparing it" };
    case "instant_confirm":
      return { status: "ready_to_pack", label: "Order confirmed and paid" };
    case "direct_momo":
      return { status: "awaiting_confirmation", label: "Order placed — awaiting seller confirmation" };
    case "cash_on_delivery":
      return { status: "ready_to_pack", label: "Order confirmed — you'll pay cash on delivery" };
  }
}

// What a group is stamped with when it is delivered: the time, and the
// commission fixed from the pricing in force right now. GrappStore orders are
// GRAPPlive's own sales (no seller to charge), so they carry none.
function deliveredStamp(g: OrderGroup): { deliveredAt: number; commissionGHS: number; payoutReleaseAt: number } {
  const deliveredAt = Date.now();
  // The seller's money from this sale is held until then (or until the buyer
  // says they're happy). The days come from the pricing settings in force now,
  // and are shorter for a seller whose ID has been verified.
  const pricing = currentPricing();
  const holdDays = isSellerIdVerifiedSync(g.sellerId) ? pricing.verifiedPayoutHoldDays : pricing.payoutHoldDays;
  const payoutReleaseAt = deliveredAt + holdDays * 24 * 60 * 60 * 1000;
  const commissionGHS =
    g.paymentMethod === "grapplive_fulfilled" || g.sellerId === "grapplive-official"
      ? 0
      : commissionFor(currentPricing(), groupTotal(g), getSellerJoinedAtSync(g.sellerId), deliveredAt);
  return { deliveredAt, commissionGHS, payoutReleaseAt };
}

function updateGroup(
  orders: Order[],
  groupId: string,
  updater: (g: OrderGroup) => OrderGroup
): Order[] {
  return orders.map((order) => ({
    ...order,
    groups: order.groups.map((g) => (g.id === groupId ? updater(g) : g)),
  }));
}

// A cancelled order that was already paid for owes the buyer a refund (the
// items plus any delivery fee they were charged). Cash on delivery: nothing was
// paid, so nothing to refund.
function refundIfPaid(
  order: Order,
  group: OrderGroup,
  source: "buyer_cancelled" | "seller_cancelled" | "voided_by_staff",
  reason: string
) {
  if (group.paymentMethod === "cash_on_delivery" || !order.buyerPhone) return;
  useRefundsStore.getState().createRefund({
    orderGroupId: group.id,
    buyerPhone: order.buyerPhone,
    sellerId: group.sellerId,
    sellerName: group.sellerName,
    paymentMethod: group.paymentMethod,
    // A voided order was delivered, so it is refunded in full.
    amountGHS: source === "voided_by_staff" ? groupPayable(group) : cancelRefundGHS(group),
    source,
    reason,
  });
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: SHOW_SAMPLES ? initialOrders : [],

      // Mirrors the hasHydrated pattern already used by useWishlistStore,
      // useFollowingStore, useCartStore, and useGrappStoreCartStore. This
      // store is persisted too but was missed in that pass — any screen
      // that reads `orders` (e.g. the checkout confirmation page) needs
      // this to avoid rendering fixture data on the server, then flashing
      // to the real persisted orders once the client catches up.
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      placeOrder: (groupInputs, deliveryDetails) => {
        set((state) => {
          const orderId = nextOrderId(state.orders);

          // The buyer's phone and delivery area, so a rider can reach them —
          // and the area the delivery fee is worked out for.
          const buyerPhone = useAppStore.getState().phone || undefined;
          const deliveryArea = useLocationStore.getState().areaName ?? undefined;

          const groups: OrderGroup[] = groupInputs.map((input, idx) => {
            const { status: initialStatus, label: initialLabel } = initialStatusAndLabel(input.paymentMethod);
            const sellerSubtotal = roundMoney(input.items.reduce((sum, i) => sum + i.priceGHS * i.quantity, 0));
            const fee = deliveryFeeFor(input.paymentMethod, input.sellerId, deliveryArea ?? null, sellerSubtotal);

            return {
              id: `${orderId}-g${idx + 1}`,
              sellerId: input.sellerId,
              sellerName: input.sellerName,
              items: input.items,
              paymentMethod: input.paymentMethod,
              status: initialStatus,
              deliveryFeeGHS: fee.feeGHS,
              deliveryFeeChargedGHS: fee.chargedToBuyerGHS,
              riderPayGHS: splitDeliveryFee(currentPricing(), fee.feeGHS).riderGHS,
              deliverySlot: input.deliverySlot,
              ...(referralFor(input.sellerId) ? { referredBy: referralFor(input.sellerId) } : {}),
              buyerNote: input.paymentMethod === "direct_momo" ? "Payment sent — awaiting confirmation" : undefined,
              history: [entry(initialStatus, initialLabel, buyerPhone ? { role: "buyer", id: buyerPhone } : { role: "system" })],
            };
          });

          const instantConfirmChargeGHS = groups.some((g) => g.paymentMethod === "instant_confirm")
            ? currentPricing().instantConfirmFeeGHS
            : 0;
          const newOrder: Order = {
            id: orderId,
            groups,
            buyerPhone,
            deliveryArea,
            deliveryDetails,
            placedAt: Date.now(),
            instantConfirmChargeGHS,
          };
          return { orders: [newOrder, ...state.orders] };
        });
        // Stock follows orders: what was just bought is no longer available. (Products
        // that aren't in the seller catalogue, like GrappStore's, are left alone.)
        for (const g of groupInputs) {
          for (const item of g.items) useCatalogStore.getState().adjustStock(item.productId, -item.quantity);
        }
      },

      markBuyerPaid: (groupId) =>
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) =>
            g.paymentMethod === "direct_momo" && g.status === "awaiting_confirmation" && g.buyerMarkedPaidAt === undefined
              ? { ...g, buyerMarkedPaidAt: Date.now() }
              : g
          ),
        })),

      confirmPayment: (groupId) =>
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            status: "preparing",
            history: [
              ...g.history,
              entry("preparing", "Seller confirmed payment — preparing your order", { role: "seller", id: g.sellerId }),
            ],
          })),
        })),

      requestDelivery: (groupId) =>
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            status: "ready_for_pickup",
            failedAttempt: undefined,
            riderName: undefined,
            etaMinutes: undefined,
            history: [
              ...g.history,
              entry("ready_for_pickup", "Delivery requested — waiting for a rider", { role: "seller", id: g.sellerId }),
            ],
          })),
        })),

      cancelByBuyer: (groupId, buyerPhone) => {
        const order = get().orders.find((o) => o.groups.some((g) => g.id === groupId));
        const group = order?.groups.find((g) => g.id === groupId);
        if (!order || !group) return "invalid";
        if (order.buyerPhone && order.buyerPhone !== buyerPhone) return "not_buyer";
        if (!canCancelGroup(group)) return "not_cancellable";

        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            status: "cancelled",
            history: [...g.history, entry("cancelled", "Cancelled by the buyer", { role: "buyer", id: buyerPhone })],
          })),
        }));
        refundIfPaid(order, group, "buyer_cancelled", "Cancelled by the buyer");
        restock(group);
        return "ok";
      },

      cancelBySeller: (groupId, sellerId, reason) => {
        const order = get().orders.find((o) => o.groups.some((g) => g.id === groupId));
        const group = order?.groups.find((g) => g.id === groupId);
        if (!order || !group) return "invalid";
        // GrappStore has no seller account: only staff may cancel its orders.
        const mayAct =
          group.sellerId === sellerId &&
          (sellerId !== "grapplive-official" || isStaffSession());
        if (!mayAct) return "not_seller";
        if (!canCancelGroup(group)) return "not_cancellable";

        const why = reason.trim() || "No reason given";
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            status: "cancelled",
            history: [
              ...g.history,
              entry(
                "cancelled",
                `Cancelled by the seller — ${why}`,
                // GrappStore has no seller account, so it is staff who cancel its orders.
                sellerId === "grapplive-official" ? { role: "staff", id: useAppStore.getState().phone || undefined } : { role: "seller", id: sellerId },
                why
              ),
            ],
          })),
        }));
        refundIfPaid(order, group, "seller_cancelled", `Cancelled by the seller: ${why}`);
        restock(group);
        return "ok";
      },

      applyDeliveryUpdate: (groupId, update) =>
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            ...(update.status === "delivered" && g.deliveredAt === undefined ? deliveredStamp(g) : {}),
            status: update.status,
            ...(update.failedAttempt ? { failedAttempt: update.failedAttempt } : {}),
            riderName: update.riderName === undefined ? g.riderName : update.riderName ?? undefined,
            etaMinutes: update.etaMinutes === undefined ? g.etaMinutes : update.etaMinutes ?? undefined,
            history: [...g.history, entry(update.status, update.label, update.by ?? sessionActor())],
          })),
        })),

      markDelivered: (groupId) =>
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            ...(g.deliveredAt === undefined ? deliveredStamp(g) : {}),
            status: "delivered",
            history: [...g.history, entry("delivered", "Delivered", sessionActor())],
          })),
        })),

      confirmSatisfied: (groupId, buyerPhone) => {
        const order = get().orders.find((o) => o.groups.some((g) => g.id === groupId));
        const group = order?.groups.find((g) => g.id === groupId);
        if (!order || !group) return "invalid";
        if (order.buyerPhone && order.buyerPhone !== buyerPhone) return "not_buyer";
        if (group.status !== "delivered") return "not_delivered";
        if (group.voided) return "voided";
        if (group.buyerSatisfiedAt !== undefined) return "already";
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            buyerSatisfiedAt: Date.now(),
            history: [
              ...g.history,
              entry("delivered", "Buyer said they're happy with the order", { role: "buyer", id: buyerPhone }),
            ],
          })),
        }));
        return "ok";
      },

      voidGroup: (groupId, reason) => {
        if (!isStaffSession()) return "forbidden";
        const order = get().orders.find((o) => o.groups.some((g) => g.id === groupId));
        const group = order?.groups.find((g) => g.id === groupId);
        if (!order || !group) return "invalid";
        if (group.voided) return "already_voided";
        // A delivered order is the one that "counts" and so the one that needs
        // voiding; anything earlier is called off with the cancel flows instead.
        if (group.status !== "delivered") return "not_completed";
        const why = reason.trim();
        if (why.length < 3) return "reason_required";

        const by: Actor = { role: "staff", id: useAppStore.getState().phone || undefined };
        const at = Date.now();
        set((state) => ({
          orders: updateGroup(state.orders, groupId, (g) => ({
            ...g,
            voided: { at, by, reason: why },
            history: [...g.history, entry("delivered", `Voided by GRAPPlive — ${why}`, by, why)],
          })),
        }));
        refundIfPaid(order, group, "voided_by_staff", `Voided by GRAPPlive: ${why}`);
        return "ok";
      },
    }),
    {
      name: "grapplelive-orders",
      storage: safeJSONStorage,
      // Once: take the sample orders off browsers that already saved them.
      version: 1,
      migrate: (saved) => {
        const state = saved as { orders: Order[] };
        if (SHOW_SAMPLES) return state;
        const samples = new Set(initialOrders.map((o) => o.id));
        return { ...state, orders: state.orders.filter((o) => !samples.has(o.id)) };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
