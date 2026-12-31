"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { useDashboardData } from "./useDashboardData";
import { LiveConnect, LiveOrderDetail } from "./LiveOrders";
import { liveProblem, searchLive, useLiveOrders, withoutSamples, type LiveOrder } from "@/lib/dashboard/liveOrders";
import { useEscalations } from "@/lib/dashboard/escalations";
import { OrderScreen } from "./OrderScreen";
import { useNow } from "@/lib/hooks/useNow";
import { useDeliveryStore } from "@/lib/store/useDeliveryStore";
import { useCashLedgerStore } from "@/lib/store/useCashLedgerStore";
import { useDisputesStore } from "@/lib/store/useDisputesStore";
import { useRefundsStore } from "@/lib/store/useRefundsStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { buildQueue, orderHref, searchOrders } from "@/lib/dashboard/support";

const row = "block bg-white border border-gl-border rounded-xl px-4 py-3 min-h-11 active:bg-gl-bg-muted";

const FILTERS = ["All", "Delivery", "Money"] as const;
const tag = "text-xs font-semibold rounded-md px-2 py-0.5 mr-2";
// As in the owner's sketch: delivery and cash stand out, the rest stay quiet.
const urgent = `${tag} bg-[#FDE3D3] text-[#8A2E0B]`;
const quiet = `${tag} bg-[#ECE6DC] text-gl-text`;

function waited(since: number, now: number): string {
  const min = Math.max(0, Math.floor((now - since) / 60000));
  if (min < 60) return `${min} min`;
  return min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
}

export function SupportDesk() {
  const deliveries = useDeliveryStore((s) => s.deliveries);
  const entries = useCashLedgerStore((s) => s.entries);
  const disputes = useDisputesStore((s) => s.disputes);
  const refunds = useRefundsStore((s) => s.refunds);
  const stored = useOrdersStore((s) => s.orders);
  const orders = withoutSamples(stored, useLiveOrders((s) => s.connected));
  const now = useNow();
  const { counts } = useDashboardData();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [query, setQuery] = useState("");
  const queue = buildQueue({ deliveries, entries, disputes, refunds }, now);
  const [selected, setSelected] = useState<string | null>(null);
  // Wide screens show the order beside the list; narrow ones follow the link to its own page.
  const open = (groupId: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || !window.matchMedia("(min-width: 1024px)").matches) return;
    e.preventDefault();
    setSelected(groupId);
  };
  const shown = selected ?? queue[0]?.groupId ?? orders[0]?.groups[0]?.id ?? null;
  const mark = (groupId: string) => (shown === groupId ? `${row} lg:border-gl-brand` : row);
  const inFilter = (f: (typeof FILTERS)[number]) =>
    queue.filter((i) => f === "All" || (f === "Delivery") === (i.kind === "Delivery"));
  const checks = [
    { label: "Seller checks", href: "/grappdashboard/seller-checks", n: counts.sellerChecks ?? 0 },
    { label: "Rider ID reviews", href: "/grappdashboard/rider-ids", n: counts.riderIds ?? 0 },
  ].filter((c) => c.n > 0);
  const router = useRouter();
  // A live order opens beside the list on wide screens, and on its own screen on narrow ones.
  const pickLive = (key: string) => {
    if (window.matchMedia("(min-width: 1024px)").matches) setSelected(key);
    else router.push(`/grappdashboard/live/${encodeURIComponent(key)}`);
  };
  const live = useLiveOrders((s) => s.orders);
  const liveShown = live.find((o) => o.key === selected);
  const liveRows = query.trim().length >= 2 ? searchLive(live, query) : live.filter((o) => liveProblem(o, now));
  const liveRow = (o: LiveOrder) => (
    <button key={o.key} onClick={() => pickLive(o.key)} aria-pressed={selected === o.key} className={`${mark(o.key)} text-left`}>
      <span className="block text-[14px] text-gl-text"><span className={urgent}>Live</span>{o.buyer_name} · {o.name}</span>
      <span className="block text-xs text-gl-text-secondary mt-1">{liveProblem(o, now) ?? o.status} · #{o.id}</span>
    </button>
  );
  const stuck = live.filter((o) => liveProblem(o, now)).length;
  const escalated = useEscalations((s) => s.list);
  const searching = query.trim().length >= 2;
  // With nothing typed, show the newest orders so a new one is visible straight away.
  const hits = searching ? searchOrders(orders, query) : orders.slice(0, 5).flatMap((order) => order.groups.map((group) => ({ order, group })));

  const orderList = (
    <>
      {!searching && hits.length > 0 && <h2 className="text-[13px] font-semibold text-gl-text">Latest orders</h2>}
      {hits.map(({ order, group }) => (
        <Link key={group.id} href={orderHref(group.id)} onClick={open(group.id)} aria-current={shown === group.id || undefined} className={mark(group.id)}>
          <div className="text-[13px] font-semibold text-gl-text">{group.sellerName} · {group.items.map((i) => i.itemName).join(", ")}</div>
          <div className="text-xs text-gl-text-secondary">{order.buyerPhone ?? "No phone"} · {group.status.replaceAll("_", " ")} · {group.id}</div>
        </Link>
      ))}
      {searching && hits.length === 0 && <p className="text-xs text-gl-text-secondary">No order matches.</p>}

    </>
  );

  return (
    <div className="mx-3 md:mx-5 mb-4 lg:grid lg:grid-cols-[minmax(280px,2fr)_minmax(0,3fr)] lg:gap-4 lg:items-start">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Find a customer or order"
        placeholder="Search order, phone, name, seller or item"
        className="lg:col-span-2 w-full md:w-[calc(100%-13rem)] min-h-12 border border-gl-border rounded-xl px-4 text-[16px] bg-white text-gl-text"
      />
    <div className="flex flex-col gap-3 mt-3 lg:mt-0">
      {searching && orderList}
      <LiveConnect />
      {searching ? liveRows.map(liveRow) : (
        <>
          {filter !== "Money" && liveRows.map(liveRow)}
          {live.filter((o) => !liveProblem(o, now)).slice(0, 5).map(liveRow)}
        </>
      )}
      {/* Escalated orders sit above everything else until someone resolves them. */}
      {!searching && escalated.map((e) => {
        const isLive = live.some((o) => o.key === e.ref);
        const inner = (
          <>
            <span className="block text-[14px] text-gl-text"><span className={urgent}>Lead</span>{e.label}</span>
            <span className="block text-xs text-gl-text-secondary mt-1">{e.reason}</span>
          </>
        );
        return isLive ? (
          <button key={e.ref} onClick={() => pickLive(e.ref)} className={`${mark(e.ref)} text-left`}>{inner}</button>
        ) : (
          <Link key={e.ref} href={orderHref(e.ref)} onClick={open(e.ref)} className={mark(e.ref)}>{inner}</Link>
        );
      })}
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`min-h-11 px-4 rounded-lg text-[13px] font-semibold ${filter === f ? "bg-gl-brand text-white" : "bg-[#ECE6DC] text-gl-text"}`}
          >
            {f} {inFilter(f).length + (f === "Money" ? 0 : stuck)}
          </button>
        ))}
      </div>
      {inFilter(filter).length === 0 && (filter === "Money" || stuck === 0) && <p className="text-xs text-gl-text-secondary">No problems right now.</p>}
      {inFilter(filter).map((i) => (
        <Link key={i.key} href={orderHref(i.groupId)} onClick={open(i.groupId)} aria-current={shown === i.groupId || undefined} className={mark(i.groupId)}>
          <div className="text-[14px] text-gl-text">
            <span className={i.kind === "Delivery" || i.kind === "Cash" ? urgent : quiet}>{i.kind}</span>#{i.groupId} · {i.who}
          </div>
          <div className="text-xs text-gl-text-secondary mt-1">{i.reason} · waiting {waited(i.since, now)}</div>
        </Link>
      ))}
      {filter === "All" &&
        checks.map((c) => (
          <Link key={c.href} href={c.href} className={row}>
            <span className={quiet}>Check</span>
            <span className="text-[14px] text-gl-text">{c.label}: {c.n} waiting</span>
          </Link>
        ))}
      {!searching && orderList}
    </div>
    <div className="hidden lg:block lg:sticky lg:top-4 bg-white border border-gl-border rounded-2xl p-4 lg:min-h-[calc(100dvh-160px)] lg:flex lg:flex-col">
      {liveShown ? (
        <LiveOrderDetail order={liveShown} />
      ) : shown ? (
        <OrderScreen key={shown} groupId={shown} stacked />
      ) : (
        <p className="border border-dashed border-gl-border rounded-lg px-3 py-10 text-center text-[13px] text-gl-text-secondary">
          Choose a problem or an order to see it here.
        </p>
      )}
    </div>
    </div>
  );
}
