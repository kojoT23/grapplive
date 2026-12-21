"use client";

import { formatMoney } from "@/lib/money";
import { useState } from "react";
import { useOrdersStore, type VoidResult } from "@/lib/store/useOrdersStore";
import {
  actorText,
  groupPayable,
  paymentMethodLabel,
  type Order,
  type OrderGroup,
  type OrderHistoryEntry,
} from "@/lib/mock-data/orders";
import { formatWhen } from "@/lib/utils/formatWhen";

const ghs = (n: number) => `GHS ${formatMoney(n)}`;
const MAX_SHOWN = 40;

const voidErrors: Record<Exclude<VoidResult, "ok">, string> = {
  forbidden: "Only GRAPPlive staff can void an order.",
  invalid: "That order wasn't found.",
  already_voided: "This order is already voided.",
  not_completed: "Only a delivered order can be voided. Cancel an earlier one instead.",
  reason_required: "Say why, in a few words, so the record makes sense later.",
};

function when(entry: OrderHistoryEntry) {
  // Entries written before real times were recorded only have display text.
  return entry.at ? formatWhen(entry.at) : entry.timestamp;
}

function AuditRow({ order, group }: { order: Order; group: OrderGroup }) {
  const voidGroup = useOrdersStore((s) => s.voidGroup);
  const [open, setOpen] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleVoid = () => {
    const result = voidGroup(group.id, reason);
    if (result === "ok") {
      setVoiding(false);
      setReason("");
      setError("");
      setOpen(true);
    } else {
      setError(voidErrors[result]);
    }
  };

  return (
    <div className="border border-gl-border rounded-lg p-3 mb-2.5">
      <div className="flex items-start justify-between gap-2 mb-0.5">
        <div className="text-xs font-semibold text-gl-text">
          Order {order.id} · {group.sellerName}
        </div>
        <span
          className={`shrink-0 text-xs font-semibold rounded px-1.5 py-0.5 ${
            group.voided ? "bg-gl-red text-white" : "bg-gl-bg-muted text-gl-text-secondary"
          }`}
        >
          {group.voided ? "Voided" : group.status.replace(/_/g, " ")}
        </span>
      </div>
      <div className="text-xs text-gl-text-secondary mb-1.5">
        {ghs(groupPayable(group))} · {paymentMethodLabel(group.paymentMethod)}
        {order.placedAt ? ` · placed ${formatWhen(order.placedAt)}` : ""}
      </div>

      {group.voided && (
        <div className="text-xs text-gl-text bg-gl-bg-muted rounded-md px-2 py-1.5 mb-1.5">
          Voided {formatWhen(group.voided.at)} by {actorText(group.voided.by)}: {group.voided.reason}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button onClick={() => setOpen((v) => !v)} className="text-xs font-semibold text-gl-brand active:opacity-60">
          {open ? "Hide history" : `History (${group.history.length})`}
        </button>
        {group.status === "delivered" && !group.voided && !voiding && (
          <button onClick={() => setVoiding(true)} className="text-xs font-semibold text-gl-red active:opacity-60">
            Void this order
          </button>
        )}
      </div>

      {open && (
        <ol className="mt-2 border-l border-gl-border pl-3">
          {group.history.map((h, i) => (
            <li key={i} className="mb-1.5 last:mb-0">
              <div className="text-xs text-gl-text">{h.label}</div>
              <div className="text-xs text-gl-text-secondary">
                {when(h)} · {actorText(h.by)}
                {h.reason && !h.label.includes(h.reason) ? ` · ${h.reason}` : ""}
              </div>
            </li>
          ))}
        </ol>
      )}

      {voiding && (
        <div className="mt-2.5 border border-gl-red rounded-lg p-2.5">
          <p className="text-xs text-gl-text mb-1.5">
            This order stays on record but stops counting toward sales, commission and the seller&apos;s payout. A paid
            order is refunded to the buyer. It can&apos;t be undone.
          </p>
          <label htmlFor={`void-reason-${group.id}`} className="block text-xs font-semibold text-gl-text mb-1">
            Why is it being voided?
          </label>
          <input
            id={`void-reason-${group.id}`}
            type="text"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError("");
            }}
            placeholder="e.g. duplicate of order o12, test order"
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-1.5 focus:border-gl-brand"
          />
          {error && (
            <p className="text-xs text-gl-red mb-1.5" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleVoid}
              className="flex-1 bg-gl-red text-white rounded-md py-2 text-xs font-semibold active:opacity-80"
            >
              Void order
            </button>
            <button
              onClick={() => {
                setVoiding(false);
                setReason("");
                setError("");
              }}
              className="flex-1 border border-gl-border-strong rounded-md py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Every order and what happened to it: who did what and when, with the one
// correction staff can make — voiding a delivered order that shouldn't count.
// Nothing here deletes anything (ROADMAP.md §16 phase 3).
export function OrdersAuditBoard() {
  const orders = useOrdersStore((s) => s.orders);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const rows = orders
    .flatMap((order) => order.groups.map((group) => ({ order, group })))
    .filter(
      ({ order, group }) =>
        q === "" ||
        order.id.toLowerCase().includes(q) ||
        group.id.toLowerCase().includes(q) ||
        group.sellerName.toLowerCase().includes(q) ||
        (order.buyerPhone ?? "").includes(q)
    );

  return (
    <div className="px-3 md:px-5">
      <label htmlFor="orders-search" className="block text-xs font-semibold text-gl-text mb-1">
        Find an order
      </label>
      <input
        id="orders-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Order number, seller or buyer's phone"
        className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-3 focus:border-gl-brand"
      />
      {rows.length === 0 ? (
        <div className="border border-dashed border-gl-border-strong rounded-lg p-4 text-center text-xs text-gl-text-secondary">
          No orders match.
        </div>
      ) : (
        rows.slice(0, MAX_SHOWN).map(({ order, group }) => <AuditRow key={group.id} order={order} group={group} />)
      )}
      {rows.length > MAX_SHOWN && (
        <p className="text-xs text-gl-text-secondary text-center">
          Showing the latest {MAX_SHOWN} of {rows.length}. Search to narrow it down.
        </p>
      )}
    </div>
  );
}
