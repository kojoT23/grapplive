"use client";

import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { DASHBOARD_SECTIONS } from "@/lib/dashboard/nav";
import { SupportDesk } from "./SupportDesk";
import { useDashboardData } from "./useDashboardData";

// The dashboard's front page: the four headline numbers the old Ops hub showed, and a list of the
// sections that have something waiting. (Stage 2 turns this into one work queue with timers.)
export function Overview() {
  const { summary, counts, disputeAttentionCount } = useDashboardData();
  const needs = summary.needAttention + disputeAttentionCount;
  const tiles = [
    { label: "Needs attention", value: needs, warn: needs > 0 },
    { label: "Open requests", value: summary.openRequests, warn: false },
    { label: "In progress", value: summary.inProgress, warn: false },
    { label: "Scheduled", value: summary.scheduled, warn: false },
  ];
  const waiting = DASHBOARD_SECTIONS.filter((s) => (counts[s.id] ?? 0) > 0);

  return (
    <div>
      <div className="mx-3 md:mx-5 mb-3 grid grid-cols-2 md:grid-cols-4 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className={`border rounded-lg px-3 py-3 ${t.warn ? "border-gl-amber" : "border-gl-border"}`}>
            <div className="text-xs text-gl-text-secondary mb-0.5 leading-tight">{t.label}</div>
            <div className="text-[20px] font-semibold text-gl-text">{t.value}</div>
          </div>
        ))}
      </div>
      {(summary.cashDisputes > 0 || summary.cashOwedByRidersGHS > 0) && (
        <div className="mx-3 md:mx-5 mb-3 text-xs text-gl-text-secondary">
          {summary.cashDisputes > 0 ? `${summary.cashDisputes} cash dispute${summary.cashDisputes > 1 ? "s" : ""} open. ` : ""}
          {summary.cashOwedByRidersGHS > 0 ? `Riders owe GHS ${formatMoney(summary.cashOwedByRidersGHS)} in total.` : ""}
        </div>
      )}

      <SupportDesk />

      <h2 className="mx-3 md:mx-5 mb-2 text-[13px] font-semibold text-gl-text">Waiting for you</h2>
      {waiting.length === 0 ? (
        <p className="mx-3 md:mx-5 text-[12px] text-gl-text-secondary">Nothing is waiting right now.</p>
      ) : (
        <ul className="mx-3 md:mx-5 flex flex-col gap-2">
          {waiting.map((s) => (
            <li key={s.id}>
              <Link
                href={s.href}
                className="flex items-center justify-between min-h-11 border border-gl-border rounded-lg px-3 active:bg-gl-bg-muted"
              >
                <span className="text-[13px] text-gl-text">{s.label}</span>
                <span className="text-xs font-semibold bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-full px-2 py-0.5">
                  {counts[s.id]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
