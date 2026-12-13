import { describe, it, expect, beforeEach } from "vitest";
import { useCatalogStore, migrateCatalogState, type NewCatalogProductInput } from "./useCatalogStore";
import { useAppStore } from "./useAppStore";
import { useSellerIdentityStore, DEMO_SELLER_ID } from "./useSellerIdentityStore";
import { catalogProducts } from "@/lib/mock-data/catalog";

function baseInput(overrides: Partial<NewCatalogProductInput> = {}): NewCatalogProductInput {
  return {
    name: "Test Product",
    priceGHS: 100,
    stockCount: 5,
    status: "live",
    category: "fashion",
    ...overrides,
  };
}

describe("useCatalogStore", () => {
  beforeEach(() => {
    // Reset every store this depends on to a known, isolated state —
    // these are module-level singletons, so without this, tests would
    // leak state into each other via import order.
    useCatalogStore.setState({ products: [...catalogProducts], hasHydrated: true });
    useAppStore.setState({ phone: "", isVerified: false, roles: [], activeRole: null });
    useSellerIdentityStore.setState({ identitiesByPhone: {}, hasHydrated: true });
  });

  describe("addProduct", () => {
    it("assigns a unique id following the existing p<n> pattern", () => {
      const id = useCatalogStore.getState().addProduct(baseInput());
      expect(id).toMatch(/^p\d+$/);
      expect(useCatalogStore.getState().products.some((p) => p.id === id)).toBe(true);
    });

    it("adds the new product to the front of the list", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ name: "Newest" }));
      expect(useCatalogStore.getState().products[0].id).toBe(id);
    });

    it("stamps the demo seller when no session exists", () => {
      const id = useCatalogStore.getState().addProduct(baseInput());
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.sellerId).toBe(DEMO_SELLER_ID);
    });

    it("stamps a genuinely new seller's own identity, not the demo seller's", () => {
      useSellerIdentityStore.getState().getOrCreateSellerId("+233501234567", "Kofi's Shop");
      // A second, different phone creates a second, non-demo identity —
      // see useSellerIdentityStore's own tests for the "first phone gets
      // the demo seller" rule this relies on.
      const newSellerId = useSellerIdentityStore
        .getState()
        .getOrCreateSellerId("+233559876543", "Ama's Boutique");
      useAppStore.setState({ phone: "+233559876543" });

      const id = useCatalogStore.getState().addProduct(baseInput());
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.sellerId).toBe(newSellerId);
      expect(product?.sellerName).toBe("Ama's Boutique");
      expect(product?.sellerId).not.toBe(DEMO_SELLER_ID);
    });

    it("ROADMAP.md §2.2: normalizes live + zero stock to out_of_stock", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "live", stockCount: 0 }));
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.status).toBe("out_of_stock");
    });

    it("keeps live status when stock is actually positive", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "live", stockCount: 10 }));
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.status).toBe("live");
    });

    it("does not touch draft status regardless of stock level", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "draft", stockCount: 0 }));
      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.status).toBe("draft");
    });

    it("does not touch paused status regardless of stock level", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "paused", stockCount: 0 }));
      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.status).toBe("paused");
    });
  });

  describe("updateProduct", () => {
    it("updates the matching product and leaves others untouched", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ name: "Original" }));
      const otherId = useCatalogStore.getState().products[1]?.id;

      useCatalogStore.getState().updateProduct(id, baseInput({ name: "Renamed" }));

      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.name).toBe("Renamed");
      if (otherId) {
        expect(
          useCatalogStore.getState().products.find((p) => p.id === otherId)?.name
        ).not.toBe("Renamed");
      }
    });

    it("ROADMAP.md §2.2: auto-flips to out_of_stock when stock drops to zero", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "live", stockCount: 10 }));

      useCatalogStore.getState().updateProduct(id, baseInput({ status: "live", stockCount: 0 }));

      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.status).toBe(
        "out_of_stock"
      );
    });

    it("ROADMAP.md §2.2: auto-flips back to live when restocked", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ status: "live", stockCount: 0 })); // becomes out_of_stock

      useCatalogStore
        .getState()
        .updateProduct(id, baseInput({ status: "out_of_stock", stockCount: 10 }));

      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.status).toBe("live");
    });

    it("is a no-op when the id doesn't match any product", () => {
      const before = useCatalogStore.getState().products;
      useCatalogStore.getState().updateProduct("does-not-exist", baseInput());
      expect(useCatalogStore.getState().products).toEqual(before);
    });
  });

  describe("deleteProduct", () => {
    it("removes exactly the matching product", () => {
      const id = useCatalogStore.getState().addProduct(baseInput());
      const countBefore = useCatalogStore.getState().products.length;

      useCatalogStore.getState().deleteProduct(id);

      expect(useCatalogStore.getState().products.length).toBe(countBefore - 1);
      expect(useCatalogStore.getState().products.some((p) => p.id === id)).toBe(false);
    });
  });

  describe("subcategory (ROADMAP.md §16 phase 7m)", () => {
    it("keeps a sub-category that belongs to the product's category", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ category: "phones", subcategory: "earbuds" }));
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.subcategory).toBe("earbuds");
    });

    it("drops a sub-category from a different category or one that doesn't exist", () => {
      const a = useCatalogStore
        .getState()
        .addProduct(baseInput({ category: "beauty", subcategory: "earbuds" }));
      const b = useCatalogStore
        .getState()
        .addProduct(baseInput({ category: "beauty", subcategory: "nope" }));
      const products = useCatalogStore.getState().products;
      expect(products.find((p) => p.id === a)?.subcategory).toBeUndefined();
      expect(products.find((p) => p.id === b)?.subcategory).toBeUndefined();
    });

    it("on update, clears the old sub-category when the category changes without a new one", () => {
      const id = useCatalogStore
        .getState()
        .addProduct(baseInput({ category: "phones", subcategory: "earbuds" }));
      useCatalogStore.getState().updateProduct(id, baseInput({ category: "beauty" }));
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      expect(product?.category).toBe("beauty");
      expect(product?.subcategory).toBeUndefined();
    });

    it("on update, can set a sub-category and then clear it", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ category: "beauty" }));
      useCatalogStore
        .getState()
        .updateProduct(id, baseInput({ category: "beauty", subcategory: "skincare" }));
      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.subcategory).toBe("skincare");
      useCatalogStore.getState().updateProduct(id, baseInput({ category: "beauty" }));
      expect(useCatalogStore.getState().products.find((p) => p.id === id)?.subcategory).toBeUndefined();
    });
  });

  describe("migrateCatalogState (phase 7n)", () => {
    it("fills a missing sub-category on a saved sample product", () => {
      const saved = { products: [{ ...catalogProducts[0], subcategory: undefined }] };
      const out = migrateCatalogState(saved, 0) as { products: { subcategory?: string }[] };
      expect(out.products[0].subcategory).toBe(catalogProducts[0].subcategory);
    });

    it("leaves a sub-category the seller already set, and products that aren't samples", () => {
      const saved = {
        products: [
          { ...catalogProducts[0], subcategory: "dresses" },
          { ...catalogProducts[1], id: "p150", subcategory: undefined },
        ],
      };
      const out = migrateCatalogState(saved, 0) as { products: { id: string; subcategory?: string }[] };
      expect(out.products[0].subcategory).toBe("dresses");
      expect(out.products[1].subcategory).toBeUndefined();
    });

    it("does nothing when already at the latest version or when there is nothing saved", () => {
      const saved = { products: [{ ...catalogProducts[0], subcategory: undefined }] };
      expect(migrateCatalogState(saved, 2)).toBe(saved);
      expect(migrateCatalogState(null, 0)).toBeNull();
    });

    it("switches offers on for the sample products that take them, once, and keeps the private minimum", () => {
      const sample = catalogProducts.find((p) => p.id === "p3")!;
      expect(sample.allowOffers).toBe(true);
      const saved = { products: [{ ...sample, allowOffers: undefined, minOfferGHS: undefined }] };
      const out = migrateCatalogState(saved, 1) as { products: { allowOffers?: boolean; minOfferGHS?: number }[] };
      expect(out.products[0]).toMatchObject({ allowOffers: true, minOfferGHS: sample.minOfferGHS });
    });

    it("leaves offers alone on products that aren't samples or that a seller already set", () => {
      const sample = catalogProducts.find((p) => p.id === "p3")!;
      const saved = { products: [{ ...sample, allowOffers: false }, { ...catalogProducts[1], id: "p150", allowOffers: undefined }] };
      const out = migrateCatalogState(saved, 1) as { products: { allowOffers?: boolean }[] };
      expect(out.products[0].allowOffers).toBe(false);
      expect(out.products[1].allowOffers).toBeUndefined();
    });
  });

  describe("offer settings (phase 7y)", () => {
    const find = (id: string) => useCatalogStore.getState().products.find((p) => p.id === id);

    it("keeps allow-offers with a minimum below the price", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ allowOffers: true, minOfferGHS: 70 }));
      expect(find(id)).toMatchObject({ allowOffers: true, minOfferGHS: 70 });
    });
    it("drops a minimum that is not below the price, but keeps offers on", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ allowOffers: true, minOfferGHS: 100 }));
      expect(find(id)?.allowOffers).toBe(true);
      expect(find(id)?.minOfferGHS).toBeUndefined();
    });
    it("ignores a minimum when offers are off", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ allowOffers: false, minOfferGHS: 70 }));
      expect(find(id)?.allowOffers).toBeUndefined();
      expect(find(id)?.minOfferGHS).toBeUndefined();
    });
    it("turning offers off on an edit clears the minimum too", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ allowOffers: true, minOfferGHS: 70 }));
      useCatalogStore.getState().updateProduct(id, baseInput());
      expect(find(id)?.allowOffers).toBeUndefined();
      expect(find(id)?.minOfferGHS).toBeUndefined();
    });
    it("a price cut below the old minimum drops the minimum on the next save", () => {
      const id = useCatalogStore.getState().addProduct(baseInput({ allowOffers: true, minOfferGHS: 70 }));
      useCatalogStore.getState().updateProduct(id, baseInput({ priceGHS: 60, allowOffers: true, minOfferGHS: 70 }));
      expect(find(id)?.allowOffers).toBe(true);
      expect(find(id)?.minOfferGHS).toBeUndefined();
    });
  });
});
