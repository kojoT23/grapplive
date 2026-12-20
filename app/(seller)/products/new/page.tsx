"use client";

import { productProblem } from "@/lib/validation/limits";
import { ScheduledDeliveryToggle } from "@/components/products/ScheduledDeliveryToggle";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { ProductImageUploader } from "@/components/ui/ProductImageUploader";
import { CategoryFields } from "@/components/seller/CategoryFields";
import { OfferSettingsFields } from "@/components/seller/OfferSettingsFields";
import type { ProductCategory, ProductStatus } from "@/lib/mock-data/catalog";

// No "out_of_stock" option here on purpose — it's not a manual choice,
// useCatalogStore derives and enforces it from stockCount on every save
// (ROADMAP.md §2.2). Setting status "Live" with stockCount 0 here will
// immediately normalize to out_of_stock.
const statusOptions: { value: ProductStatus; label: string }[] = [
  { value: "live", label: "Live" },
  { value: "draft", label: "Draft" },
  { value: "paused", label: "Paused" },
];

export default function NewProductPage() {
  const { isChecking } = useRequireAuth("sell");
  const router = useRouter();
  const addProduct = useCatalogStore((s) => s.addProduct);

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
  const [isSaving, setIsSaving] = useState(false);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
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
    const id = addProduct({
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
    });
    router.push(`/products/${id}`);
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-8">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => router.back()} className="active:opacity-60 transition-opacity">
          <IconArrowLeft size={18} className="text-gl-text" />
        </button>
        <h1 className="text-[14px] font-semibold text-gl-text">Add product</h1>
      </div>

      <label className="block mb-3">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Product name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Kente-print ankara dress"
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
            placeholder="0"
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none"
          />
        </label>
        <label className="flex-1 block">
          <span className="text-xs font-semibold text-gl-text-secondary mb-1 block">Stock</span>
          <input
            type="number"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="0"
            className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 text-[12px] text-gl-text outline-none"
          />
        </label>
      </div>

      <div className="mb-6">
        <span className="text-xs font-semibold text-gl-text-secondary mb-1.5 block">Status</span>
        <div className="flex gap-2">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStatus(opt.value)}
              className={`flex-1 text-xs font-semibold py-2 rounded-lg border transition-colors ${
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
        {isSaving ? "Saving…" : "Save product"}
      </button>
    </div>
  );
}
