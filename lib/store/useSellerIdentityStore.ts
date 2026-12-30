import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { getSellerById } from "@/lib/mock-data/sellers";
import { useAppStore } from "@/lib/store/useAppStore";
import { bookIdFor } from "@/lib/sales/book";
import type { SellerType } from "@/lib/seller/onboarding";

// ROADMAP.md §1.1: picking "Sell" at /auth/role-selector used to just set
// activeRole on useAppStore — it never created a real seller identity, so
// every seller-facing page hardcoded CURRENT_SELLER_ID = "s1" regardless
// of who actually verified their phone. This store is that missing link:
// a real, persisted phone -> seller id mapping, created the moment
// someone picks "Sell" for the first time.
//
// DEMO_SELLER_ID ("s1") is the seller this app ships fixture data for —
// products, a storefront, orders, everything. Whoever is FIRST to pick
// "Sell" in a given browser inherits that identity, so the existing demo
// experience keeps working exactly as it did before this store existed
// (including for anyone who already has a persisted session from before
// this fix shipped — see getOrCreateSellerId below). Any DIFFERENT phone
// that later picks "Sell" in that same browser gets a genuinely new,
// empty seller instead of silently sharing/overwriting s1's real data —
// that silent-sharing was the actual bug this store fixes.
export const DEMO_SELLER_ID = "s1";

export type SellerIdentity = {
  id: string;
  phone: string;
  name: string;
  ordersCompleted: number;
  replyTime: string;
  // When they signed up (ms): the start of their commission-free period.
  // Absent on identities saved before this existed; those count as past it.
  joinedAt?: number;
  // What they said best describes them at signup. A hint only; absent on
  // identities created before it was asked.
  sellerType?: SellerType;
  // The readable part of their shop link, /s/<handle> (ROADMAP.md §16 phase 6b).
  // Absent until chosen; a sample seller then uses their sample handle. Changing it
  // appends the old one to `handleHistory`, which stays as redirects.
  handle?: string;
  hasBoth?: boolean; // shop and online on one account, as the owner said (7-B42)
  onlineType?: SellerType; // what they were online before switching to the shop (7-B40)
  handleHistory?: { handle: string; changedAt: number }[];
};

type SellerIdentityState = {
  // Keyed by phone, not id — phone is the lookup direction the app
  // actually needs (given a verified phone, which seller is this?).
  identitiesByPhone: Record<string, SellerIdentity>;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  // Returns the existing seller id for `phone` if one exists; otherwise
  // creates a fresh identity and returns its new id. `name` is only used
  // when actually creating a new (non-demo) identity.
  setSellerType: (phone: string, sellerType: SellerType) => void;
  setShopName: (phone: string, name: string) => void;
  setHasBoth: (phone: string, hasBoth: boolean) => void;
  // `fresh`: a real signup, which never gets the demo seller's name and samples.
  getOrCreateSellerId: (phone: string, name: string, sellerType?: SellerType, fresh?: boolean) => string;
};

export const useSellerIdentityStore = create<SellerIdentityState>()(
  persist(
    (set, get) => ({
      identitiesByPhone: {},
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      setSellerType: (phone, sellerType) =>
        set((state) => {
          const identity = state.identitiesByPhone[phone];
          if (!identity) return state;
          const was = identity.sellerType;
          const onlineType = sellerType === "walk_in_shop" && was && was !== "walk_in_shop" ? was : identity.onlineType;
          return { identitiesByPhone: { ...state.identitiesByPhone, [phone]: { ...identity, sellerType, ...(onlineType ? { onlineType } : {}) } } };
        }),

      setHasBoth: (phone, hasBoth) =>
        set((state) => {
          const identity = state.identitiesByPhone[phone];
          return identity ? { identitiesByPhone: { ...state.identitiesByPhone, [phone]: { ...identity, hasBoth } } } : state;
        }),

      setShopName: (phone, name) =>
        set((state) => {
          const identity = state.identitiesByPhone[phone];
          if (!identity || !name.trim()) return state;
          return { identitiesByPhone: { ...state.identitiesByPhone, [phone]: { ...identity, name: name.trim().slice(0, 40) } } };
        }),

      getOrCreateSellerId: (phone, name, sellerType, fresh) => {
        const existing = get().identitiesByPhone[phone];
        if (existing) return existing.id;

        const demoAlreadyClaimed = Object.values(get().identitiesByPhone).some(
          (identity) => identity.id === DEMO_SELLER_ID
        );
        const demoSeller = !demoAlreadyClaimed && !fresh ? getSellerById(DEMO_SELLER_ID) : undefined;

        const identity: SellerIdentity = demoSeller
          ? {
              id: DEMO_SELLER_ID,
              phone,
              name: demoSeller.name,
              ordersCompleted: demoSeller.ordersCompleted,
              replyTime: demoSeller.replyTime,
              joinedAt: Date.now(),
              ...(sellerType ? { sellerType } : {}),
            }
          : {
              id: `s${Date.now()}`,
              phone,
              name: name.trim() || "My Store",
              ordersCompleted: 0,
              replyTime: "Usually within a day",
              joinedAt: Date.now(),
              ...(sellerType ? { sellerType } : {}),
            };

        set((state) => ({
          identitiesByPhone: { ...state.identitiesByPhone, [phone]: identity },
        }));
        return identity.id;
      },
    }),
    {
      name: "grapplive-seller-identity",
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Non-hook accessor for use inside other stores' action bodies (e.g.
// useCatalogStore's addProduct), where React hooks aren't available.
// Resolves to whichever identity the currently-authenticated phone
// already has, WITHOUT creating one — falls back to the demo seller if
// there's no session yet, so calling code never has to special-case "no
// one's logged in" separately.
export function getCurrentSellerIdSync(): string {
  const phone = useAppStore.getState().phone;
  const identity = phone ? useSellerIdentityStore.getState().identitiesByPhone[phone] : undefined;
  return identity?.id ?? DEMO_SELLER_ID;
}

// The sales book open now: the shop's or the online one (7-B39).
export function getCurrentBookIdSync(): string {
  const phone = useAppStore.getState().phone;
  const identity = phone ? useSellerIdentityStore.getState().identitiesByPhone[phone] : undefined;
  return bookIdFor(getCurrentSellerIdSync(), identity?.sellerType);
}

// When a seller signed up, for their commission-free period. Undefined when it
// isn't known (an identity saved before join dates were recorded, or a fixture
// seller nobody has signed in as), which the pricing rules treat as past it.
export function getSellerJoinedAtSync(sellerId: string): number | undefined {
  return Object.values(useSellerIdentityStore.getState().identitiesByPhone).find((i) => i.id === sellerId)
    ?.joinedAt;
}
