import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { isStaffSession, useAppStore } from "@/lib/store/useAppStore";
import { useRiderIdentityStore, type RiderVehicle } from "@/lib/store/useRiderIdentityStore";
import {
  guarantorProblem,
  normalizeGhPhone,
  MAX_ACCESS_LOG,
  normalizePlate,
  payoutProblem,
  plateProblem,
  type AccessLogEntry,
  type MomoNetwork,
  type RiderPrivate,
} from "@/lib/rider/privateDetails";

// A rider's plate, MoMo payout number and guarantor (ROADMAP.md §16 phase 7-B9). Kept in their
// own store, keyed by rider id, so the rider record that many screens read never carries them.
// Only the rider themselves, signed in as a rider, can write their own details; only a staff
// session can read anyone's (`staffRiderPrivate`), and a rider reads their own (`ownRiderPrivate`).
//
// Prototype limit: like every store here, this is saved in the browser and so is only as
// private as that browser. Real protection (encryption, access logs, who may read what) is
// the backend, phase 8.

export type SavePrivateResult = "ok" | "forbidden" | "invalid";

const STORAGE_KEY = "grapplive-rider-private";

// Is the signed-in session this rider, in rider mode?
function isThisRider(riderId: string): { phone: string } | null {
  const app = useAppStore.getState();
  const rider = app.phone ? useRiderIdentityStore.getState().identitiesByPhone[app.phone] : undefined;
  return app.activeRole === "deliver" && rider && rider.id === riderId ? { phone: app.phone } : null;
}

type RiderPrivateState = {
  records: Record<string, RiderPrivate>;
  accessLog: AccessLogEntry[]; // append-only: who opened a guarantor's details, when, and why
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // Plate and payout together (they are asked together). Replacing an existing payout number or
  // network starts the cash-out waiting period.
  saveVehicleAndPayout: (
    riderId: string,
    input: { vehicle: RiderVehicle; plate: string; network: MomoNetwork; number: string }
  ) => SavePrivateResult;
  saveGuarantor: (riderId: string, input: { name: string; phone: string }) => SavePrivateResult;
  // Staff only. Returns the guarantor's name and number, and writes the access to the log first.
  // A reason is required, so the rider can see why.
  revealGuarantor: (riderId: string, reason: string) => { name: string; phone: string } | null;
};

export const useRiderPrivateStore = create<RiderPrivateState>()(
  persist(
    (set, get) => ({
      records: {},
      accessLog: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      saveVehicleAndPayout: (riderId, { vehicle, plate, network, number }) => {
        if (!isThisRider(riderId)) return "forbidden";
        if (plateProblem(vehicle, plate) || payoutProblem(network, number)) return "invalid";
        const payoutNumber = normalizeGhPhone(number) as string;
        const before = get().records[riderId];
        const replaced =
          before?.payoutNumber !== undefined && (before.payoutNumber !== payoutNumber || before.payoutNetwork !== network);
        set((state) => ({
          records: {
            ...state.records,
            [riderId]: {
              ...before,
              riderId,
              plate: vehicle === "bicycle" ? undefined : normalizePlate(plate),
              payoutNetwork: network,
              payoutNumber,
              ...(replaced ? { payoutChangedAt: Date.now() } : {}),
            },
          },
        }));
        return "ok";
      },

      revealGuarantor: (riderId, reason) => {
        if (!isStaffSession()) return null;
        const record = get().records[riderId];
        const why = reason.trim();
        if (!record?.guarantorName || !record.guarantorPhone || why.length < 3) return null;
        const at = Date.now();
        // The log entry is written before anything is handed back, so there is no way to look
        // without it being recorded.
        set((state) => ({
          accessLog: [
            ...state.accessLog,
            { id: `acc-${at.toString(36)}-${state.accessLog.length + 1}`, riderId, byPhone: useAppStore.getState().phone, at, what: "guarantor" as const, reason: why },
          ].slice(-MAX_ACCESS_LOG),
        }));
        return { name: record.guarantorName, phone: record.guarantorPhone };
      },

      saveGuarantor: (riderId, { name, phone }) => {
        const me = isThisRider(riderId);
        if (!me) return "forbidden";
        if (guarantorProblem(name, phone, me.phone)) return "invalid";
        set((state) => ({
          records: {
            ...state.records,
            [riderId]: { ...state.records[riderId], riderId, guarantorName: name.trim(), guarantorPhone: normalizeGhPhone(phone) as string },
          },
        }));
        return "ok";
      },
    }),
    {
      name: STORAGE_KEY,
      storage: safeJSONStorage,
      partialize: (state) => ({ records: state.records, accessLog: state.accessLog }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// A rider's own record, or undefined for anyone else (including staff: staff use staffRiderPrivate).
export function ownRiderPrivate(riderId: string): RiderPrivate | undefined {
  return isThisRider(riderId) ? useRiderPrivateStore.getState().records[riderId] : undefined;
}

// What staff may see of a rider without opening anything: plate, payout (the caller masks the
// number) and whether a guarantor is on file. The guarantor's name and number are NOT here:
// staff get them only through revealGuarantor, which logs the look.
export type StaffRiderView = Omit<RiderPrivate, "guarantorName" | "guarantorPhone"> & { hasGuarantor: boolean };

export function staffRiderPrivate(riderId: string): StaffRiderView | undefined {
  if (!isStaffSession()) return undefined;
  const record = useRiderPrivateStore.getState().records[riderId];
  if (!record) return undefined;
  const { guarantorName, guarantorPhone, ...rest } = record;
  return { ...rest, hasGuarantor: Boolean(guarantorName && guarantorPhone) };
}
