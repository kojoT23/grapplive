import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { isStaffSession, useAppStore } from "@/lib/store/useAppStore";
import { useRiderIdentityStore, type RiderVehicle } from "@/lib/store/useRiderIdentityStore";
import {
  guarantorProblem,
  normalizeGhPhone,
  normalizePlate,
  payoutProblem,
  plateProblem,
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
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // Plate and payout together (they are asked together). Replacing an existing payout number or
  // network starts the cash-out waiting period.
  saveVehicleAndPayout: (
    riderId: string,
    input: { vehicle: RiderVehicle; plate: string; network: MomoNetwork; number: string }
  ) => SavePrivateResult;
  saveGuarantor: (riderId: string, input: { name: string; phone: string }) => SavePrivateResult;
};

export const useRiderPrivateStore = create<RiderPrivateState>()(
  persist(
    (set, get) => ({
      records: {},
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
      partialize: (state) => ({ records: state.records }),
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

// Any rider's record, for a GRAPPlive staff session only.
export function staffRiderPrivate(riderId: string): RiderPrivate | undefined {
  return isStaffSession() ? useRiderPrivateStore.getState().records[riderId] : undefined;
}
