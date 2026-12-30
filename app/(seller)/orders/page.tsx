"use client";

import { formatMoney } from "@/lib/money";
import { useState } from "react";
import { TabBar } from "@/components/ui/TabBar";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { useDeliveryStore, latestDeliveryForGroup } from "@/lib/store/useDeliveryStore";
import { DeliveryOrderCard, CancelledOrderCard, isRiderManaged } from "@/components/orders/DeliveryOrderCard";
import { deliveryNeedsSeller } from "@/lib/mock-data/deliveries";
import { slotLabel } from "@/lib/mock-data/deliverySlots";
import { requestDeliveryForGroup } from "@/lib/delivery/dispatch";
import { OnlineOrders } from "@/components/sync/OnlineOrders";
import { CashToConfirm } from "@/components/orders/CashToConfirm";
import { RefundsAndDisputes } from "@/components/orders/RefundsAndDisputes";
import { SellerCancelOrder } from "@/components/orders/SellerCancelOrder";
import { sellerTabs } from "@/lib/nav/seller-tabs";
import { flattenGroups, groupTotal, paymentMethodLabel, type FlatOrderGroup, type OrderStatus } from "@/lib/mock-data/orders";

type FilterTab = "needs_action" | "preparing" | "delivered";

const NEEDS_ACTION_STATUSES: OrderStatus[] = ["awaiting_confirmation", "ready_to_pack"];
const PREPARING_STATUSES: OrderStatus[] = [
  "preparing",
  "ready_for_pickup",
  "rider_assigned",
  "out_for_delivery",
];
const DELIVERED_STATUSES: OrderStatus[] = ["delivered"];

function formatGHS(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

function itemsSummary(group: FlatOrderGroup) {
  return group.items.map((i) => `${i.itemName} × ${i.quantity}`).join(", ");
}

function OrderCard({
  group,
  justUpdated,
  onConfirmPayment,
  onRequestDelivery,
  onMarkDelivered,
}: {
  group: FlatOrderGroup;
  justUpdated: boolean;
  onConfirmPayment: (id: string) => void;
  onRequestDelivery: (id: string) => void;
  onMarkDelivered: (id: string) => void;
}) {
  const flashClass = justUpdated ? "gl-status-flash" : "";
  const total = groupTotal(group);
  const delivery = useDeliveryStore((s) => latestDeliveryForGroup(s.deliveries, group.id));

  if (group.status === "cancelled") {
    return <CancelledOrderCard group={group} flashClass={flashClass} />;
  }

  if (isRiderManaged(group, delivery)) {
    return (
      <DeliveryOrderCard
        group={group}
        delivery={delivery}
        flashClass={flashClass}
        actingSellerId={group.sellerId}
        onRequestDelivery={onRequestDelivery}
      />
    );
  }

  if (group.status === "awaiting_confirmation") {
    return (
      <div className={`mx-3 md:mx-5 mb-2 border-[1.5px] border-gl-brand rounded-lg p-3 bg-gl-brand-soft-bg ${flashClass}`}>
        <div className="flex justify-between mb-1">
          <span className="text-xs font-semibold text-gl-brand-soft-text">
            {group.buyerMarkedPaidAt ? "BUYER SAYS THEY'VE PAID" : "AWAITING YOUR CONFIRMATION"}
          </span>
          <span className="text-xs text-gl-brand-soft-text">Direct MoMo</span>
        </div>
        <div className="text-xs text-gl-text mb-0.5">{itemsSummary(group)}</div>
        <div className="text-xs text-gl-text-secondary mb-2">
          {formatGHS(total)} · {group.buyerNote}
        </div>
        <div className="text-xs text-gl-text-secondary mb-2">
          {group.buyerMarkedPaidAt
            ? "Check your MoMo for the payment, then confirm it below."
            : "The buyer hasn't said they've paid yet."}
        </div>
        <button
          onClick={() => onConfirmPayment(group.id)}
          className="w-full bg-gl-brand text-white rounded-md py-2 text-xs font-semibold transition-transform active:scale-[0.98] active:opacity-90"
        >
          Confirm payment received
        </button>
      </div>
    );
  }

  if (group.status === "ready_to_pack") {
    return (
      <div className={`mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3 ${flashClass}`}>
        <div className="flex justify-between mb-1">
          <span className="text-xs font-semibold text-gl-green">PAID · READY TO PACK</span>
          <span className="text-xs text-gl-text-secondary">Instant Confirm</span>
        </div>
        <div className="text-xs text-gl-text mb-0.5">{itemsSummary(group)}</div>
        <div className="text-xs text-gl-text-secondary mb-2">
          {formatGHS(total)}
          {group.isResellerOrder && group.resellerMarkupGHS
            ? ` · Reseller order · GHS ${group.resellerMarkupGHS} markup`
            : ""}
        </div>
        <button
          onClick={() => onRequestDelivery(group.id)}
          className="w-full bg-white text-gl-text border border-gl-border-strong rounded-md py-2 text-xs font-semibold transition-colors active:bg-gl-bg-muted"
        >
          Request delivery
        </button>
      </div>
    );
  }

  if (group.status === "preparing") {
    return (
      <div className={`mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3 ${flashClass}`}>
        <div className="flex justify-between mb-1">
          <span className="text-xs font-semibold text-gl-amber">PREPARING</span>
          <span className="text-xs text-gl-text-secondary">
            {paymentMethodLabel(group.paymentMethod)}
          </span>
        </div>
        <div className="text-xs text-gl-text">{itemsSummary(group)}</div>
        <div className="text-xs text-gl-text-secondary">
          {formatGHS(total)} · Ready for a rider
        </div>
        <button
          onClick={() => onRequestDelivery(group.id)}
          className="mt-2 w-full bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-90"
        >
          Request delivery
        </button>
      </div>
    );
  }

  if (group.status === "out_for_delivery") {
    return (
      <div className={`mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3 ${flashClass}`}>
        <div className="flex justify-between mb-1">
          <span className="text-xs font-semibold text-gl-text-secondary">OUT FOR DELIVERY</span>
          <span className="text-xs text-gl-text-secondary">
            {paymentMethodLabel(group.paymentMethod)}
          </span>
        </div>
        <div className="text-xs text-gl-text mb-0.5">{itemsSummary(group)}</div>
        <div className="text-xs text-gl-text-secondary mb-2">
          {formatGHS(total)}
          {group.riderName ? ` · Rider: ${group.riderName}` : ""}
          {group.etaMinutes ? ` · ETA ${group.etaMinutes} min` : ""}
        </div>
        <button
          onClick={() => onMarkDelivered(group.id)}
          className="w-full bg-white text-gl-text border border-gl-border-strong rounded-md py-2 text-xs font-semibold transition-colors active:bg-gl-bg-muted"
        >
          Mark as delivered
        </button>
      </div>
    );
  }

  return (
    <div className={`mx-3 md:mx-5 mb-2 border border-gl-border rounded-lg p-3 opacity-70 ${flashClass}`}>
      <div className="flex justify-between mb-1">
        <span className="text-xs font-semibold text-gl-text-secondary">DELIVERED</span>
        <span className="text-xs text-gl-text-secondary">
          {paymentMethodLabel(group.paymentMethod)}
        </span>
      </div>
      <div className="text-xs text-gl-text">{itemsSummary(group)}</div>
      <div className="text-xs text-gl-text-secondary">{formatGHS(total)}</div>
    </div>
  );
}

export default function OrdersPage() {
  const { isChecking } = useRequireAuth("sell");
  const currentSellerId = useCurrentSellerId();
  const orders = useOrdersStore((s) => s.orders);
  const confirmPayment = useOrdersStore((s) => s.confirmPayment);
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const markDelivered = useOrdersStore((s) => s.markDelivered);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("needs_action");
  const [recentlyUpdatedId, setRecentlyUpdatedId] = useState<string | null>(null);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  // flattenGroups returns every seller's groups (and GrappStore's); a seller's
  // own orders page should only ever show their own.
  const groups = flattenGroups(orders).filter((g) => g.sellerId === currentSellerId);
  // A failed delivery attempt needs the seller's attention too (re-request a
  // rider, or sort out the problem), so it counts as needing action.
  const needsAction = (g: FlatOrderGroup) =>
    NEEDS_ACTION_STATUSES.includes(g.status) ||
    (g.status === "ready_for_pickup" && deliveryNeedsSeller(latestDeliveryForGroup(deliveries, g.id)));
  const needsActionCount = groups.filter(needsAction).length;

  const filteredGroups = groups.filter((g) => {
    if (activeFilter === "needs_action") return needsAction(g);
    if (activeFilter === "preparing") return PREPARING_STATUSES.includes(g.status) && !needsAction(g);
    return DELIVERED_STATUSES.includes(g.status);
  });

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "needs_action", label: `Needs action (${needsActionCount})` },
    { key: "preparing", label: "Preparing" },
    { key: "delivered", label: "Delivered" },
  ];

  const flashThenRun = (groupId: string, action: (id: string) => void) => {
    action(groupId);
    setRecentlyUpdatedId(groupId);
    setTimeout(() => setRecentlyUpdatedId(null), 1000);
  };

  return (
    <div className="pb-16">
      <h1 className="px-3 md:px-5 pt-3.5 pb-2 text-[14px] font-semibold text-gl-text">Orders</h1>

      <OnlineOrders as="seller" />
      <CashToConfirm sellerId={currentSellerId} />
      <RefundsAndDisputes sellerId={currentSellerId} />

      <div className="flex gap-1.5 px-3 md:px-5 pb-2.5 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveFilter(tab.key)}
            className={`text-xs font-semibold px-2.5 py-1.5 rounded-full whitespace-nowrap transition-colors ${
              activeFilter === tab.key
                ? "bg-gl-brand text-white"
                : "bg-gl-bg-muted text-gl-text-secondary active:bg-gl-border"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredGroups.length === 0 ? (
        <div className="px-3 md:px-5 py-8 text-center text-xs text-gl-text-secondary">
          Nothing here right now.
        </div>
      ) : (
        filteredGroups.map((group) => (
          <div key={group.id}>
            {group.deliverySlot && group.status !== "delivered" && group.status !== "cancelled" && (
              <div className="mx-3 md:mx-5 mb-1 text-xs font-semibold text-gl-brand">
                📅 Deliver {slotLabel(group.deliverySlot)}
              </div>
            )}
            <OrderCard
              group={group}
              justUpdated={group.id === recentlyUpdatedId}
              onConfirmPayment={(id) => flashThenRun(id, confirmPayment)}
              onRequestDelivery={(id) => flashThenRun(id, requestDeliveryForGroup)}
              onMarkDelivered={(id) => flashThenRun(id, markDelivered)}
            />
            <SellerCancelOrder group={group} actingSellerId={currentSellerId} />
          </div>
        ))
      )}

      <TabBar tabs={sellerTabs} activeHref="/orders" />
    </div>
  );
}
