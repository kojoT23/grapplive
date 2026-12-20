"use client";

import { productProblem } from "@/lib/validation/limits";
import { ScheduledDeliveryToggle } from "@/components/products/ScheduledDeliveryToggle";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { IconArrowLeft, IconTrash } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { SaleCard } from "@/components/products/SaleCard";
import { isOnSale } from "@/lib/seller/storeTools";
import { useNow } from "@/lib/hooks/useNow";
import { useCurrentSellerId } from "@/lib/hooks/useCurrentSellerId";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { ProductImageUploader } from "@/components/ui/ProductImageUploader";
import { CategoryFields } from "@/components/seller/CategoryFields";
import { OfferSettingsFields } from "@/components/seller/OfferSettingsFields";
import type { ProductCategory, ProductStatus } from "@/lib/mock-data/catalog";

// "Out of stock" is included here only so an already-out_of_stock
// product's current status renders correctly in the dropdown — it's not
// really a free manual choice. useCatalogStore enforces this on every
// save (ROADMAP.md §2.2): picking it while stockCount > 0 gets corrected
// back to "live" automatically, and a live product that runs out of
// stock gets flipped to it automatically, whichever form was used.
const statusOptions: { value: ProductStatus; label: string }[] = [
  { value: "live", label: "Live" },
  { value: "draft", label: "Draft" },
  { value: "out_of_stock", label: "Out of stock" },
  { value: "paused", label: "Paused" },
];

export default function EditProductPage() {
  const { isChecking } = useRequireAuth("sell");
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const currentSellerId = useCurrentSellerId();
  const products = useCatalogStore((s) => s.products);
  const updateProduct = useCatalogStore((s) => s.updateProduct);
  const deleteProduct = useCatalogStore((s) => s.deleteProduct);

  const product = products.find((p) => p.id === params.id && p.sellerId === currentSellerId);

  const [name, setName] = useState("");
  const [priceGHS, setPriceGHS] = useState("");
  const [stock, setStock] = useState("");
  const [status, setStatus] = useState<ProductStatus>("draft");
  const [category, setCategory] = useState<ProductCategory>("fashion");
  const [subcategory, setSubcategory] = useState("");
  const [allowOffers, setAllowOffers] = useState(false);
  const [minOffer, setMinOffer] = useState("");
  const [scheduledDelivery, setScheduledDelivery] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const now = useNow();
  const [isSaving, setIsSaving] = useState(false);

  // Copy the product into the form fields on first sight of it and whenever
  // it changes. Done by comparing against the last product seen during
  // render, not in an effect (react-hooks/set-state-in-effect).
  const [syncedProduct, setSyncedProduct] = useState<typeof product | null>(null);
  if (product !== syncedProduct && (product || syncedProduct)) {
    setSyncedProduct(product ?? null);
    if (product) {
      setName(product.name);
      setPriceGHS(String(product.priceGHS));
      setStock(String(product.stockCount ?? 0));
      setStatus(product.status);
      setCategory(product.category);
      setSubcategory(product.subcategory ?? "");
      setAllowOffers(product.allowOffers ?? false);
      setMinOffer(product.minOfferGHS !== undefined ? String(product.minOfferGHS) : "");
      setScheduledDelivery(product.scheduledDelivery ?? false);
      setImages(product.images ?? []);
    }
  }

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="px-3 md:px-5 pt-3.5">
        <Link href="/products" className="flex items-center gap-1 text-xs text-gl-text-secondary mb-4 active:opacity-60 transition-opacity">
          <IconArrowLeft size={14} /> Back
        </Link>
        <div className="text-[12px] text-gl-text-secondary">Product not found.</div>
      </div>
    );
  }

  // The first thing wrong, in words (lib/validation/limits.ts); shown once something has been typed.
  const problem = productProblem({ name, priceGHS: Number(priceGHS), stockCount: Number(stock), allowOffers, minOfferGHS: allowOffers && minOffer !== "" ? Number(minOffer) : undefined, });
  const isValid = problem === null;
  const showProblem = problem !== null && (priceGHS !== "" || stock !== "");

  const handleSave = () => {
    if (!isValid) return;
    setIsSaving(true);
    updateProduct(product.id, {
      name: name.trim(),
      priceGHS: Number(priceGHS),
      stockCount: Number(stock),
      status,
      category,
      subcategory: subcategory || undefined,
      allowOffers: allowOffers || undefined,
      minOfferGHS: allowOffers && minOffer !== "" ? Number(minOffer) : undefined,
      scheduledDelivery: scheduledDelivery || undefined,
      images: images.length > 0 ? images : undefined,
      isResellerItem: product.isResellerItem,
      resellerMarkupGHS: product.resellerMarkupGHS,
      draftNote: product.draftNote,
      unitsSold: product.unitsSold,
      originalPriceGHS: product.originalPriceGHS,
      discountPercent: product.discountPercent,
      rating: product.rating,
      reviewCount: product.reviewCount,
    });
    router.push("/products");
  };

  const handleDelete = () => {
    deleteProduct(product.id);
    router.push("/products");
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-8">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={() => router.back()} className="active:opacity-60 transition-opacity">
            <IconArrowLeft size={18} className="text-gl-text" />
          </button>
          <h1 className="text-[14px] font-semibold text-gl-text">Edit product</h1>
        </div>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="text-gl-red active:opacity-60 transition-opacity"
          aria-label="Delete product"
        >
          <IconTrash size={18} />
        </button>
      </div>

      <label className="block mb-3">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Product name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none"
        />
      </label>

      <ProductImageUploader images={images} onChange={setImages} />

      <div className="flex gap-2.5 mb-3">
        <label className="flex-1 block">
          <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Price (GHS)</span>
          <input
            type="number"
            value={priceGHS}
            onChange={(e) => setPriceGHS(e.target.value)}
            disabled={product ? isOnSale(product, now) : false}
            aria-describedby="price-sale-note"
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none disabled:bg-gl-bg-muted disabled:text-gl-text-secondary"
          />
          {product && isOnSale(product, now) && (
            <span id="price-sale-note" className="text-xs text-gl-text-secondary mt-1 block">
              A sale is setting this price. End the sale to change it.
            </span>
          )}
        </label>
        <label className="flex-1 block">
          <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Stock</span>
          <input
            type="number"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none"
          />
        </label>
      </div>

      <div className="mb-6">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1.5 block">Status</span>
        <div className="grid grid-cols-2 gap-2">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStatus(opt.value)}
              className={`text-xs font-semibold py-2 rounded-lg border transition-colors ${
                status === opt.value
                  ? "bg-gl-brand text-white border-gl-brand"
                  : "bg-white text-gl-text-secondary border-gl-border-strong"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <CategoryFields
        category={category}
        subcategory={subcategory}
        onChange={(nextCategory, nextSub) => {
          setCategory(nextCategory);
          setSubcategory(nextSub);
        }}
      />

      <OfferSettingsFields
        allowOffers={allowOffers}
        minOffer={minOffer}
        onChange={(nextAllow, nextMin) => {
          setAllowOffers(nextAllow);
          setMinOffer(nextMin);
        }}
      />

      <ScheduledDeliveryToggle value={scheduledDelivery} onChange={setScheduledDelivery} />

      {product && <SaleCard product={product} />}

      {showProblem && (
        <p className="text-xs text-gl-red mb-2" role="alert">
          {problem}
        </p>
      )}

      <button
        onClick={handleSave}
        disabled={!isValid || isSaving}
        className="w-full bg-gl-brand disabled:opacity-40 text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-80 transition-opacity"
      >
        {isSaving ? "Saving…" : "Save changes"}
      </button>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center">
          <div className="w-full max-w-[480px] md:max-w-[360px] bg-white rounded-t-2xl md:rounded-2xl p-5 pb-6">
            <h2 className="text-[13px] font-semibold text-gl-text mb-1.5">Delete this product?</h2>
            <p className="text-xs text-gl-text-secondary mb-4">
              This can&apos;t be undone. Buyers will no longer be able to find this listing.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 border border-gl-border-strong text-gl-text rounded-lg py-2.5 text-[12px] font-semibold active:bg-gl-bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 bg-gl-red text-white rounded-lg py-2.5 text-[12px] font-semibold active:opacity-80 transition-opacity"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
