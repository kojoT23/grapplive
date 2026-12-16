import type { RiderVehicle } from "@/lib/store/useRiderIdentityStore";

// A rider's private details (ROADMAP.md §16 phase 7-B9): vehicle plate, MoMo payout number and
// a guarantor. They are kept apart from the rider record that buyers, sellers and many pages
// read, shown masked everywhere except where someone needs the whole value, and a changed
// payout number cannot be cashed out for a while (a stolen phone is the classic way to
// redirect a rider's money). Pure rules only; the store that keeps them is useRiderPrivateStore.

export type MomoNetwork = "mtn" | "telecel" | "airteltigo";

export const momoNetworkLabels: Record<MomoNetwork, string> = {
  mtn: "MTN Mobile Money",
  telecel: "Telecel Cash",
  airteltigo: "AT Money",
};

// A Ghana mobile number as 0XXXXXXXXX, from however it was typed (spaces, dashes, +233, 233).
// Numbers can move between networks, so the prefix is NOT matched to the network chosen.
export function normalizeGhPhone(raw: string): string | null {
  let digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+233")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("233") && digits.length === 12) digits = `0${digits.slice(3)}`;
  return /^0[25]\d{8}$/.test(digits) ? digits : null;
}

// "0245551234" -> "024 ••• 234": enough to recognise your own number, not to use it.
export function maskPhone(phone: string): string {
  const n = normalizeGhPhone(phone);
  if (!n) return "•••";
  return `${n.slice(0, 3)} ••• ${n.slice(-3)}`;
}

// Ghana plates look like GR-4821-24 or GT 123-21. Letters, digits, spaces and hyphens only.
export function normalizePlate(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, " ");
}

export function plateProblem(vehicle: RiderVehicle, raw: string): string | null {
  if (vehicle === "bicycle") return null; // a bicycle has no plate
  const plate = normalizePlate(raw);
  if (!/^[A-Z0-9][A-Z0-9 -]{3,11}$/.test(plate) || !/[A-Z]/.test(plate) || !/\d/.test(plate)) {
    return "Enter the plate number as it is on your vehicle, like GR-4821-24.";
  }
  return null;
}

export function payoutProblem(network: string | undefined, number: string): string | null {
  if (!network || !(network in momoNetworkLabels)) return "Choose your Mobile Money network.";
  if (!normalizeGhPhone(number)) return "Enter a 10-digit Ghana mobile number, like 024 555 0192.";
  return null;
}

export function guarantorProblem(name: string, phone: string, ownPhone: string): string | null {
  if (name.trim().length < 3) return "Enter your guarantor's full name.";
  const n = normalizeGhPhone(phone);
  if (!n) return "Enter your guarantor's 10-digit Ghana mobile number.";
  const own = normalizeGhPhone(ownPhone);
  if (own && own === n) return "Your guarantor must be someone else, with their own number.";
  return null;
}

export type RiderPrivate = {
  riderId: string;
  plate?: string;
  payoutNetwork?: MomoNetwork;
  payoutNumber?: string; // 0XXXXXXXXX
  payoutChangedAt?: number; // set when an existing payout number or network is replaced
  guarantorName?: string;
  guarantorPhone?: string; // 0XXXXXXXXX
};

export const PAYOUT_COOL_OFF_HOURS = 24;

// When a rider who changed their payout number can cash out again, or null if they can now.
export function cashOutLockedUntil(record: RiderPrivate | undefined, nowMs: number): number | null {
  if (!record?.payoutChangedAt) return null;
  const until = record.payoutChangedAt + PAYOUT_COOL_OFF_HOURS * 60 * 60 * 1000;
  return nowMs < until ? until : null;
}

// Every time GRAPPlive staff open a rider's guarantor details, it is written down here and the
// rider can see it (ROADMAP.md §16 phase 7-B10). Entries are only ever added, never edited or
// removed by the app. Only the newest MAX_ACCESS_LOG are kept in the browser (the backend keeps all).
export type AccessLogEntry = {
  id: string;
  riderId: string;
  byPhone: string; // the staff member's sign-in number
  at: number;
  what: "guarantor";
  reason: string;
};

export const MAX_ACCESS_LOG = 500;

// The entries about one rider, newest first.
export function accessLogFor(log: AccessLogEntry[], riderId: string): AccessLogEntry[] {
  return log.filter((e) => e.riderId === riderId).sort((a, b) => b.at - a.at);
}

export function accessLogLine(e: AccessLogEntry): string {
  return `GRAPPlive staff (${maskPhone(e.byPhone)}) opened your guarantor details · ${e.reason}`;
}
