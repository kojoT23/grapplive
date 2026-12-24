// The walk-in shop's till (ROADMAP.md §16 phase 7-B24). Pure helpers for its screens.
import { formatMoney } from "@/lib/money";
import type { SaleEntry } from "./types";

// Names only: each shop sets its own price. A single and a pack are separate items.
export const READY_ITEMS = [
  "Bread", "Sachet water", "Milo sachet", "Milk (small tin)", "Milk sachet", "Sugar (small)", "Rice (1 olonka)", "Gari (1 olonka)",
  "Cooking oil (small)", "Tomato paste sachet", "Sardine", "Mackerel (tin)", "Egg", "Indomie", "Biscuit", "Toffee",
  "Soft drink", "Malt", "Key soap", "Washing powder sachet", "Toothpaste", "Toilet roll", "Matches", "Mosquito coil",
];

export const NOTES_GHS = [5, 10, 20, 50, 100, 200];

export function receiptLines(shop: string, e: SaleEntry, buyer?: string): string[] {
  return [
    shop,
    new Date(e.soldAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    `Served by: ${e.by.role === "owner" ? "Owner" : e.by.name}`,
    ...(buyer ? [`Buyer: ${buyer}`] : []),
    ...e.lines.map((l) => `${l.quantity} x ${l.name}   ${formatMoney(l.quantity * l.unitPriceGHS)}`),
    ...(e.deliveryGHS ? [`Delivery   ${formatMoney(e.deliveryGHS)}`] : []),
    `Total   GHS ${formatMoney(e.totalGHS)}`,
    `Paid: ${e.payment === "momo" ? (e.momoRef ? `MoMo, ref ${e.momoRef}` : "MoMo (not confirmed)") : e.payment === "cash" ? "Cash" : e.payment === "owing" ? "Not yet (owing)" : "Other"}`,
  ];
}

export function takingsOn(entries: SaleEntry[], sellerId: string, now: number) {
  const today = entries.filter(
    (e) => e.sellerId === sellerId && e.kind === "sale" && !e.voided && !e.replacesEntryId && new Date(e.soldAt).toDateString() === new Date(now).toDateString()
  );
  const sum = (p: SaleEntry["payment"]) => today.filter((e) => e.payment === p).reduce((s, e) => s + Math.round(e.totalGHS * 100), 0) / 100;
  return { cash: sum("cash"), momo: sum("momo"), owing: sum("owing"), total: today.reduce((s, e) => s + Math.round(e.totalGHS * 100), 0) / 100 };
}

// A wa.me link to the customer's own number. Without a usable number WhatsApp asks who to send to.
export function whatsappLink(phone: string | undefined, text: string): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) digits = `233${digits.slice(1)}`;
  const to = digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0") ? digits : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

// "2027-01-05" for today, in the phone's own time.
export const dateKey = (now: number) => new Date(now).toLocaleDateString("en-CA");

export const shortDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function balanceMessage(name: string, shop: string, balanceGHS: number, payBy: string | undefined, now: number): string {
  const due = !payBy ? "" : payBy < dateKey(now) ? ` It was due on ${shortDate(payBy)}.` : ` Please pay by ${shortDate(payBy)}.`;
  return `${name}, your balance at ${shop} is GHS ${formatMoney(balanceGHS)}.${due} Thank you.`;
}
