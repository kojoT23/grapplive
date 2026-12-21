import { roundMoney } from "@/lib/money";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { earnedFeeGHS } from "@/lib/delivery/earnings";

// What the rider's History screen shows (ROADMAP.md §16 phase 7-B11): a summary, a filter and a
// one-word outcome per delivery. Only views of the earnings rules in earnings.ts.

export type HistoryFilter = "all" | "delivered" | "not_delivered";

export function filterHistory(list: Delivery[], filter: HistoryFilter): Delivery[] {
  if (filter === "delivered") return list.filter((d) => d.status === "delivered");
  if (filter === "not_delivered") return list.filter((d) => d.status !== "delivered");
  return list;
}

export type HistorySummary = { total: number; delivered: number; notDelivered: number; earnedGHS: number };

export function historySummary(list: Delivery[]): HistorySummary {
  const delivered = list.filter((d) => d.status === "delivered").length;
  const earned = list.reduce((sum, d) => sum + earnedFeeGHS(d), 0);
  return { total: list.length, delivered, notDelivered: list.length - delivered, earnedGHS: roundMoney(earned) };
}

export type HistoryOutcome = "Delivered" | "Returned" | "Cancelled" | "Failed";

export function historyOutcome(d: Delivery): HistoryOutcome {
  if (d.status === "delivered") return "Delivered";
  if (d.status === "returned") return "Returned";
  if (d.status === "cancelled") return "Cancelled";
  return "Failed";
}
