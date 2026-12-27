import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";

// grapplive_staff is deliberately separate from "sell" — a marketplace
// seller is not GRAPPlive staff, and shouldn't get access to GRAPPlive's
// own internal ops screens just because they hold "sell". It's also
// modeled differently from "shop"/"sell": those two are mutually
// exclusive UI *modes* a person switches between, but grapplive_staff is
// a standing *permission* — holding it shouldn't depend on, or affect,
// which mode you're currently browsing in.
//
// "deliver" (rider) is a mode like "shop"/"sell": the rider app is a
// different set of screens you switch into, backed by its own identity
// (useRiderIdentityStore), not a permission layered on top of another mode.
type Role = "shop" | "sell" | "deliver" | "grapplive_staff";

type AppState = {
  phone: string;
  isVerified: boolean;
  roles: Role[];           // every role this user has adopted
  activeRole: Role | null; // which mode they're currently using
  hasHydrated: boolean;
  setPhone: (phone: string) => void;
  verifyOtp: (code: string) => boolean;
  addRole: (role: Role) => void;       // adopt a new MODE, switch to it (shop/sell)
  grantRole: (role: Role) => void;     // adopt a PERMISSION, without changing active mode
  revokeRole: (role: Role) => void;    // drop one role (staff sign-out), leave the rest of the session
  setActiveRole: (role: Role) => void; // switch between roles already held
  logout: () => void;
  setHasHydrated: (state: boolean) => void;
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      phone: "",
      isVerified: false,
      roles: [],
      activeRole: null,
      hasHydrated: false,

      setPhone: (phone) => set({ phone }),

      verifyOtp: (code) => {
        const ok = /^\d{4,6}$/.test(code);
        if (ok) set({ isVerified: true });
        return ok;
      },

      addRole: (role) => {
        const current = get().roles;
        const nextRoles = current.includes(role) ? current : [...current, role];
        set({ roles: nextRoles, activeRole: role });
      },

      grantRole: (role) => {
        const current = get().roles;
        if (!current.includes(role)) set({ roles: [...current, role] });
      },

      revokeRole: (role) => {
        const roles = get().roles.filter((r) => r !== role);
        const activeRole = get().activeRole === role ? (roles[0] ?? null) : get().activeRole;
        set({ roles, activeRole });
      },

      setActiveRole: (role) => {
        if (get().roles.includes(role)) set({ activeRole: role });
      },

      logout: () => set({ phone: "", isVerified: false, roles: [], activeRole: null }),

      setHasHydrated: (state) => set({ hasHydrated: state }),
    }),
    {
      name: "grapplelive-session",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Is the signed-in session GRAPPlive staff? The staff actions in the delivery,
// cash and rider stores check this, so they refuse anyone else even if a
// button were somehow reached. (Prototype: the role comes from the passphrase
// screen. A real backend checks it server-side.)
export function isStaffSession(): boolean {
  return useAppStore.getState().roles.includes("grapplive_staff");
}
