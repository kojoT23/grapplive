import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { useAppStore } from "@/lib/store/useAppStore";
import { getCurrentSellerIdSync, useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { hashPin, isValidPin, newId } from "@/lib/sales/rules";
import type { ShopActor } from "@/lib/sales/types";

// Who is working the shop's phone (ROADMAP.md §16 phase 6a). The owner is whoever
// is signed in as the seller. Attendants are added by the owner, each with a
// 4-digit PIN, and use the same phone: the sales book asks "who is recording?",
// and an attendant only gets the sales book, not payouts, products, reports or the
// team. This is a lock on a shared phone, NOT security: anyone who can sign in as
// the owner can undo it, and there is no server to enforce it. With a backend each
// attendant signs in on their own phone and the server enforces the role.
//
// Nothing is deleted: an attendant who leaves is disabled (who, when).

export type Attendant = {
  id: string;
  name: string;
  pinHash: string;
  salt: string;
  createdAt: number;
  createdBy: ShopActor;
  disabled?: { at: number; by: ShopActor };
};

type OwnerPin = { hash: string; salt: string; setAt: number };
export type Operator = { kind: "owner" } | { kind: "attendant"; id: string };

export type TeamError = "forbidden" | "invalid_name" | "invalid_pin" | "name_taken" | "pin_taken" | "owner_pin_needed" | "not_found";
export type PinResult = "ok" | "wrong_pin" | "locked" | "invalid" | "forbidden";
export type Outcome<T extends object = object> = ({ ok: true } & T) | { ok: false; error: TeamError };

export const MAX_PIN_TRIES = 5;
export const LOCK_MS = 5 * 60 * 1000;

type TeamState = {
  membersBySeller: Record<string, Attendant[]>;
  ownerPinBySeller: Record<string, OwnerPin>;
  operatorBySeller: Record<string, Operator>;
  attempts: Record<string, { count: number; lockedUntil: number }>;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // Owner only.
  setOwnerPin: (pin: string) => Outcome;
  addAttendant: (name: string, pin: string) => Outcome<{ id: string }>;
  resetAttendantPin: (attendantId: string, pin: string) => Outcome;
  disableAttendant: (attendantId: string) => Outcome;
  // Anyone at the phone, with the right PIN.
  switchToAttendant: (attendantId: string, pin: string) => PinResult;
  switchToOwner: (pin: string) => PinResult;
};

const ownerActorFor = (sellerId: string): ShopActor => {
  const phone = useAppStore.getState().phone;
  const identity = Object.values(useSellerIdentityStore.getState().identitiesByPhone).find((i) => i.id === sellerId);
  return { role: "owner", id: phone || sellerId, name: identity?.name || "Owner" };
};

const attendantActor = (a: Attendant): ShopActor => ({ role: "attendant", id: a.id, name: a.name });

// A sale can only be recorded, and the owner-only actions only run, from a seller
// session. (Same idea as the staff checks in the delivery and cash stores.)
const isSellerSession = () => useAppStore.getState().activeRole === "sell";

function operatorOf(state: TeamState, sellerId: string): Operator {
  return state.operatorBySeller[sellerId] ?? { kind: "owner" };
}

export const useShopTeamStore = create<TeamState>()(
  persist(
    (set, get) => {
      // Owner-only actions need a seller session that is currently in owner mode.
      const ownerGuard = (): { sellerId: string } | null => {
        if (!isSellerSession()) return null;
        const sellerId = getCurrentSellerIdSync();
        return operatorOf(get(), sellerId).kind === "owner" ? { sellerId } : null;
      };

      // Checks a PIN with a lockout: after MAX_PIN_TRIES wrong ones in a row the
      // target is locked for a while, so the owner's PIN can't be guessed at the till.
      const tryPin = (sellerId: string, target: string, pin: string, stored: { hash: string; salt: string } | undefined): PinResult => {
        if (!isSellerSession()) return "forbidden";
        if (!stored || !isValidPin(pin)) return "invalid";
        const key = `${sellerId}:${target}`;
        const now = Date.now();
        const rec = get().attempts[key];
        if (rec && rec.lockedUntil > now) return "locked";
        if (hashPin(pin, stored.salt) === stored.hash) {
          set((s) => ({ attempts: { ...s.attempts, [key]: { count: 0, lockedUntil: 0 } } }));
          return "ok";
        }
        const count = (rec?.count ?? 0) + 1; // the count is reset to 0 whenever a lock starts
        set((s) => ({
          attempts: { ...s.attempts, [key]: { count: count >= MAX_PIN_TRIES ? 0 : count, lockedUntil: count >= MAX_PIN_TRIES ? now + LOCK_MS : 0 } },
        }));
        return count >= MAX_PIN_TRIES ? "locked" : "wrong_pin";
      };

      return {
        membersBySeller: {},
        ownerPinBySeller: {},
        operatorBySeller: {},
        attempts: {},
        hasHydrated: false,
        setHasHydrated: (value) => set({ hasHydrated: value }),

        setOwnerPin: (pin) => {
          const g = ownerGuard();
          if (!g) return { ok: false, error: "forbidden" };
          if (!isValidPin(pin)) return { ok: false, error: "invalid_pin" };
          const salt = newId("s");
          // The owner's PIN can't match an attendant's: the PIN is how the phone tells them apart.
          const clash = (get().membersBySeller[g.sellerId] ?? []).some((a) => !a.disabled && hashPin(pin, a.salt) === a.pinHash);
          if (clash) return { ok: false, error: "pin_taken" };
          set((s) => ({
            ownerPinBySeller: { ...s.ownerPinBySeller, [g.sellerId]: { hash: hashPin(pin, salt), salt, setAt: Date.now() } },
          }));
          return { ok: true };
        },

        addAttendant: (name, pin) => {
          const g = ownerGuard();
          if (!g) return { ok: false, error: "forbidden" };
          const clean = name.trim().replace(/\s+/g, " ");
          if (clean.length < 1 || clean.length > 40) return { ok: false, error: "invalid_name" };
          if (!isValidPin(pin)) return { ok: false, error: "invalid_pin" };
          const owner = get().ownerPinBySeller[g.sellerId];
          // The owner needs their own PIN first, or an attendant could never be locked out of owner mode.
          if (!owner) return { ok: false, error: "owner_pin_needed" };
          const mine = get().membersBySeller[g.sellerId] ?? [];
          if (mine.some((a) => !a.disabled && a.name.toLowerCase() === clean.toLowerCase())) return { ok: false, error: "name_taken" };
          if (hashPin(pin, owner.salt) === owner.hash || mine.some((a) => !a.disabled && hashPin(pin, a.salt) === a.pinHash)) {
            return { ok: false, error: "pin_taken" };
          }
          const salt = newId("s");
          const attendant: Attendant = {
            id: newId("att"),
            name: clean,
            pinHash: hashPin(pin, salt),
            salt,
            createdAt: Date.now(),
            createdBy: ownerActorFor(g.sellerId),
          };
          set((s) => ({ membersBySeller: { ...s.membersBySeller, [g.sellerId]: [...(s.membersBySeller[g.sellerId] ?? []), attendant] } }));
          return { ok: true, id: attendant.id };
        },

        resetAttendantPin: (attendantId, pin) => {
          const g = ownerGuard();
          if (!g) return { ok: false, error: "forbidden" };
          if (!isValidPin(pin)) return { ok: false, error: "invalid_pin" };
          const mine = get().membersBySeller[g.sellerId] ?? [];
          const target = mine.find((a) => a.id === attendantId && !a.disabled);
          if (!target) return { ok: false, error: "not_found" };
          const owner = get().ownerPinBySeller[g.sellerId];
          if ((owner && hashPin(pin, owner.salt) === owner.hash) || mine.some((a) => a.id !== attendantId && !a.disabled && hashPin(pin, a.salt) === a.pinHash)) {
            return { ok: false, error: "pin_taken" };
          }
          const salt = newId("s");
          set((s) => ({
            membersBySeller: {
              ...s.membersBySeller,
              [g.sellerId]: mine.map((a) => (a.id === attendantId ? { ...a, salt, pinHash: hashPin(pin, salt) } : a)),
            },
            attempts: { ...s.attempts, [`${g.sellerId}:${attendantId}`]: { count: 0, lockedUntil: 0 } },
          }));
          return { ok: true };
        },

        disableAttendant: (attendantId) => {
          const g = ownerGuard();
          if (!g) return { ok: false, error: "forbidden" };
          const mine = get().membersBySeller[g.sellerId] ?? [];
          if (!mine.some((a) => a.id === attendantId && !a.disabled)) return { ok: false, error: "not_found" };
          const by = ownerActorFor(g.sellerId);
          set((s) => ({
            membersBySeller: {
              ...s.membersBySeller,
              [g.sellerId]: mine.map((a) => (a.id === attendantId ? { ...a, disabled: { at: Date.now(), by } } : a)),
            },
          }));
          return { ok: true };
        },

        switchToAttendant: (attendantId, pin) => {
          const sellerId = getCurrentSellerIdSync();
          const target = (get().membersBySeller[sellerId] ?? []).find((a) => a.id === attendantId && !a.disabled);
          if (!target) return isSellerSession() ? "invalid" : "forbidden";
          const result = tryPin(sellerId, attendantId, pin, { hash: target.pinHash, salt: target.salt });
          if (result === "ok") set((s) => ({ operatorBySeller: { ...s.operatorBySeller, [sellerId]: { kind: "attendant", id: attendantId } } }));
          return result;
        },

        switchToOwner: (pin) => {
          const sellerId = getCurrentSellerIdSync();
          const owner = get().ownerPinBySeller[sellerId];
          // No owner PIN means no team was ever set up, so there is nothing to lock.
          if (!owner) return isSellerSession() ? "invalid" : "forbidden";
          const result = tryPin(sellerId, "owner", pin, owner);
          if (result === "ok") set((s) => ({ operatorBySeller: { ...s.operatorBySeller, [sellerId]: { kind: "owner" } } }));
          return result;
        },
      };
    },
    {
      name: "grapplive-shop-team",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// ---- readers (non-hook, for stores and rules; the hook versions are in lib/hooks) ----

export const activeAttendants = (members: Attendant[] | undefined): Attendant[] => (members ?? []).filter((a) => !a.disabled);

// Who is acting right now, as an actor for the books. An attendant who has since
// been disabled (or can't be found) gets no owner rights: they stay an attendant
// until the owner's PIN is entered.
export function currentOperatorActorSync(): ShopActor {
  const sellerId = getCurrentSellerIdSync();
  const state = useShopTeamStore.getState();
  const op = operatorOf(state, sellerId);
  if (op.kind === "owner") return ownerActorFor(sellerId);
  const found = (state.membersBySeller[sellerId] ?? []).find((a) => a.id === op.id);
  return found && !found.disabled ? attendantActor(found) : { role: "attendant", id: op.id, name: "Unknown attendant" };
}

export const isAttendantModeSync = (sellerId: string): boolean => operatorOf(useShopTeamStore.getState(), sellerId).kind === "attendant";

// Is the team set up (an owner PIN exists)? Until then the phone isn't locked at all.
export const hasTeamSetupSync = (sellerId: string): boolean => !!useShopTeamStore.getState().ownerPinBySeller[sellerId];
