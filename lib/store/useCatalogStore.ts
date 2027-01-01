import { SHOW_SAMPLES } from "@/lib/config/samples";
import { startingProducts } from "@/lib/config/startingProducts";
import { productProblem } from "@/lib/validation/limits";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import {
  catalogProducts,
  type CatalogProduct,
  type ProductCategory,
  type ProductStatus,
} from "@/lib/mock-data/catalog";
import { getSubCategory } from "@/lib/mock-data/categoryTree";
import { normalizeOfferSettings } from "@/lib/offers/rules";
import { getSellerById } from "@/lib/mock-data/sellers";
import { getCurrentSellerIdSync, useSellerIdentityStore, DEMO_SELLER_ID } from "@/lib/store/useSellerIdentityStore";
import { isOnSale, saleEndsAtFrom, saleProblem, salePrice } from "@/lib/seller/storeTools";

// Replaces useProductsStore (lib/store/useProductsStore.ts, now deleted).
// That store held a disconnected shadow copy of a seller's inventory
// (SellerProduct, in lib/mock-data/products.ts, now deleted) that never
// touched catalog.ts — the real, buyer-facing product data used across
// ~20+ files. A seller adding a product via /products/new used to update
// only that shadow copy, so it never appeared anywhere a buyer could see
// it. This store fixes that by making CatalogProduct itself reactive:
// seeded from the same static `catalogProducts` fixtures every other
// buyer-facing page reads, then mutated in place via addProduct /
// updateProduct / deleteProduct. Seller CRUD pages and buyer-facing pages
// both read from here now, so there's exactly one source of truth.
//
// ROADMAP.md §1.1: which seller a product belongs to now resolves
// dynamically via getCurrentSellerIdSync (see
// lib/store/useSellerIdentityStore.ts), not a hardcoded constant —
// whoever is actually signed in as "Sell" owns the products they add.

export type SaleResult = "ok" | "invalid" | "problem" | "already_on_sale";

export type NewCatalogProductInput = {
  name: string;
  priceGHS: number;
  stockCount: number;
  status: ProductStatus;
  category: ProductCategory;
  subcategory?: string;
  allowOffers?: boolean;
  minOfferGHS?: number;
  scheduledDelivery?: boolean;
  isResellerItem?: boolean;
  resellerMarkupGHS?: number;
  draftNote?: string;
  unitsSold?: number;
  originalPriceGHS?: number;
  discountPercent?: number;
  rating?: number;
  reviewCount?: number;
  images?: string[];
};

type CatalogState = {
  products: CatalogProduct[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  addProduct: (input: NewCatalogProductInput) => string;
  updateProduct: (id: string, input: NewCatalogProductInput) => void;
  deleteProduct: (id: string) => void;
  // Stock follows orders (ROADMAP.md §16 phase 5c): placing an order lowers it,
  // cancelling one puts it back. Never below zero; a product with no stock figure
  // is left alone. A live product that reaches 0 flips to out of stock by itself.
  adjustStock: (productId: string, delta: number) => void;
  // A simple sale: a percentage off for a set time. The product carries its normal
  // price in `originalPriceGHS`, the sale price in `priceGHS`, and ends by itself.
  startSale: (productId: string, percent: number, durationHours: number) => SaleResult;
  endSale: (productId: string) => void;
  expireSales: (now: number) => void;
};

// ROADMAP.md §16 phase 7m: a sub-category only counts if it really sits under the product's
// main category. Checked on every write (add and update), whichever form or future API sent
// it, so a product can never end up under a tile that doesn't belong to its category.
function normalizeSubcategory(category: ProductCategory, subcategory?: string): string | undefined {
  return subcategory && getSubCategory(category, subcategory) ? subcategory : undefined;
}

// ROADMAP.md §16 phase 7n: the store is saved in the browser and, once saved, replaces the
// built-in sample products. Samples saved before phase 7l have no `subcategory`, so their
// Categories tiles would stay empty forever. Version 1 fills it in from the built-in samples,
// matched by id, and only where it is missing (a seller's own edit is never overwritten).
export function migrateCatalogState(persisted: unknown, fromVersion: number): unknown {
  const state = persisted as { products?: CatalogProduct[] } | null;
  if (fromVersion >= 2 || !state || !Array.isArray(state.products)) return persisted;
  const samples = new Map(catalogProducts.map((p) => [p.id, p]));
  let products = state.products;
  // Version 1: sample products get the sub-category they were given in phase 7l.
  if (fromVersion < 1) {
    products = products.map((p) => {
      const sample = samples.get(p.id);
      return p.subcategory === undefined && sample?.subcategory ? { ...p, subcategory: sample.subcategory } : p;
    });
  }
  // Version 2 (phase 7y): the sample products that take offers get them switched on, once, so
  // "Make an offer" can be seen without setting anything up. A seller's own choice after this is
  // never touched: the version only moves forward.
  products = products.map((p) => {
    const sample = samples.get(p.id);
    return p.allowOffers === undefined && sample?.allowOffers ? { ...p, allowOffers: true, minOfferGHS: sample.minOfferGHS } : p;
  });
  return { ...state, products };
}

// Phase 7y: offer settings are tidied on every save: no minimum without offers on, and a
// minimum is dropped unless it is a real amount below the price. Spread LAST-but-one so an edit
// that turns offers off really clears them (both keys are set to undefined, not left behind).
function offerSettingsOf(input: { allowOffers?: boolean; minOfferGHS?: number; priceGHS: number }) {
  const settings = normalizeOfferSettings(input);
  return { allowOffers: settings.allowOffers, minOfferGHS: settings.minOfferGHS };
}

const productCounter = 100;

function nextProductId(existing: CatalogProduct[]): string {
  const maxSuffix = existing.reduce((max, p) => {
    const match = p.id.match(/^p(\d+)$/);
    if (!match) return max;
    return Math.max(max, parseInt(match[1], 10));
  }, productCounter);
  return `p${maxSuffix + 1}`;
}

// ROADMAP.md §2.2: status and stockCount used to be two independent
// fields nothing kept in sync — a product could sit at stockCount: 0
// while still marked status: "live", shown to buyers as purchasable when
// it wasn't. This is the fix: "out of stock" is no longer something a
// seller manually declares, it's derived and enforced here, on every
// write, regardless of which form (or which future API) produced the
// input. A live product that runs out of stock is automatically flipped
// to out_of_stock; restocking it automatically flips it back to live.
// draft/paused are untouched — those stay fully seller-controlled
// regardless of stock level (e.g. pausing a listing you still have stock
// for). This is also why the add-product and edit-product forms'
// manually-selectable status options don't need to match each other on
// out_of_stock — it's never meant to be a manual choice either way.
function normalizeStatus(status: ProductStatus, stockCount: number | undefined): ProductStatus {
  const inStock = (stockCount ?? 0) > 0;
  if (status === "live" && !inStock) return "out_of_stock";
  if (status === "out_of_stock" && inStock) return "live";
  return status;
}

// A product with its sale over: the normal price is back and the sale fields are gone.
function endedSale(p: CatalogProduct): CatalogProduct {
  if (p.saleEndsAt === undefined) return p;
  const { saleEndsAt, salePrevious, originalPriceGHS, discountPercent, ...rest } = p;
  void saleEndsAt;
  void discountPercent;
  const before = salePrevious ?? { priceGHS: originalPriceGHS ?? p.priceGHS };
  return {
    ...rest,
    priceGHS: before.priceGHS,
    ...(before.originalPriceGHS !== undefined ? { originalPriceGHS: before.originalPriceGHS } : {}),
    ...(before.discountPercent !== undefined ? { discountPercent: before.discountPercent } : {}),
  };
}

// Denormalized seller fields (name, orders completed, reply time, socials,
// origin/verifiedTier/sourceType) get stamped onto every product, the
// same way every fixture product in catalog.ts already carries them —
// there's no separate Seller table (see ROADMAP.md §1.2, not yet fixed).
// name/ordersCompleted/replyTime come from useSellerIdentityStore — the
// real identity created at signup, correct for both the demo seller and
// a genuinely new one. origin/sellerSocials/verifiedTier/sourceType
// aren't part of that lightweight identity record; those still come from
// the demo seller's fixture product when sellerId is the demo seller
// ("s1"), and use sensible new-seller defaults otherwise.
function sellerTemplate() {
  const sellerId = getCurrentSellerIdSync();
  const identity = Object.values(useSellerIdentityStore.getState().identitiesByPhone).find(
    (i) => i.id === sellerId
  );
  const demoFirstProduct =
    sellerId === DEMO_SELLER_ID ? getSellerById(DEMO_SELLER_ID)?.products[0] : undefined;

  return {
    sellerId,
    sellerName: identity?.name ?? "My Store",
    sellerOrdersCompleted: identity?.ordersCompleted ?? 0,
    sellerReplyTime: identity?.replyTime ?? "Usually within a day",
    origin: demoFirstProduct?.origin ?? ("third_party_seller" as const),
    sellerSocials: demoFirstProduct?.sellerSocials ?? {},
    verifiedTier: demoFirstProduct?.verifiedTier ?? null,
    sourceType: demoFirstProduct?.sourceType ?? ("marketplace" as const),
  };
}

// The input if it is a usable product (name trimmed), otherwise null.
function acceptedProduct<T extends NewCatalogProductInput>(input: T): T | null {
  const clean = { ...input, name: input.name.trim() };
  return productProblem(clean, { strictMinOffer: false }) === null ? clean : null;
}

export const useCatalogStore = create<CatalogState>()(
  persist(
    (set, get) => ({
      products: startingProducts,
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      addProduct: (rawInput) => {
        // A product with an unusable name, price, stock or lowest offer is not saved (the screens
        // say what is wrong first; this keeps the data clean whoever calls it). "" means not saved.
        const input = acceptedProduct(rawInput);
        if (!input) return "";
        const id = nextProductId(get().products);
        const newProduct: CatalogProduct = {
          id,
          ...sellerTemplate(),
          ...input,
          subcategory: normalizeSubcategory(input.category, input.subcategory),
          ...offerSettingsOf(input),
          status: normalizeStatus(input.status, input.stockCount),
        };
        set((state) => ({ products: [newProduct, ...state.products] }));
        return id;
      },

      updateProduct: (id, rawInput) => {
        const input = acceptedProduct(rawInput);
        if (!input) return;
        set((state) => ({
          products: state.products.map((p) =>
            p.id === id
              ? {
                  ...p,
                  ...input,
                  // While a sale runs it controls the price fields: an edit made in the
                  // meantime (which carries the discounted price back) must not turn
                  // the sale price into the normal price.
                  ...(p.saleEndsAt !== undefined
                    ? { priceGHS: p.priceGHS, originalPriceGHS: p.originalPriceGHS, discountPercent: p.discountPercent, salePrevious: p.salePrevious }
                    : {}),
                  subcategory: normalizeSubcategory(input.category, input.subcategory),
                  ...offerSettingsOf(input),
                  status: normalizeStatus(input.status, input.stockCount),
                }
              : p
          ),
        }));
      },

      adjustStock: (productId, delta) =>
        set((state) => ({
          products: state.products.map((p) => {
            if (p.id !== productId || p.stockCount === undefined) return p;
            const stockCount = Math.max(0, p.stockCount + delta);
            return { ...p, stockCount, status: normalizeStatus(p.status, stockCount) };
          }),
        })),

      startSale: (productId, percent, durationHours) => {
        const product = get().products.find((p) => p.id === productId);
        if (!product) return "invalid";
        if (saleProblem(percent, durationHours)) return "problem";
        if (isOnSale(product, Date.now())) return "already_on_sale";
        // The percentage comes off what the seller charges now, and the price before
        // the sale is kept so it can be put back exactly when the sale ends.
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  salePrevious: { priceGHS: p.priceGHS, originalPriceGHS: p.originalPriceGHS, discountPercent: p.discountPercent },
                  originalPriceGHS: p.priceGHS,
                  priceGHS: salePrice(p.priceGHS, percent),
                  discountPercent: percent,
                  saleEndsAt: saleEndsAtFrom(Date.now(), durationHours),
                }
              : p
          ),
        }));
        return "ok";
      },

      endSale: (productId) => set((state) => ({ products: state.products.map((p) => (p.id === productId ? endedSale(p) : p)) })),

      expireSales: (now) =>
        set((state) =>
          state.products.some((p) => p.saleEndsAt !== undefined && p.saleEndsAt <= now)
            ? { products: state.products.map((p) => (p.saleEndsAt !== undefined && p.saleEndsAt <= now ? endedSale(p) : p)) }
            : state
        ),

      deleteProduct: (id) =>
        set((state) => ({ products: state.products.filter((p) => p.id !== id) })),
    }),
    {
      name: "grapplive-catalog",
      version: 3,
      migrate: (persisted, version) => {
        const state = migrateCatalogState(persisted, version) as CatalogState;
        if (SHOW_SAMPLES) return state;
        // Once: take the sample listings off browsers that already saved them.
        const samples = new Set(catalogProducts.map((p) => p.id));
        return { ...state, products: state.products.filter((p) => !samples.has(p.id)) };
      },
      storage: safeJSONStorage,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
