"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  IconBolt,
  IconDeviceMobile,
  IconDiamond,
  IconHanger,
  IconLayoutGrid,
  IconMoodKid,
  IconShirt,
  IconShoppingBag,
  IconSparkles,
  IconToolsKitchen2,
  type Icon,
} from "@tabler/icons-react";
import { PagedProductGrid } from "@/components/ui/PagedProductGrid";
import {
  categoryTree,
  FEATURED_ID,
  getEntriesFor,
  getFeaturedEntries,
  type CategoryEntry,
} from "@/lib/mock-data/categoryTree";
import { catalogProducts, type ProductCategory } from "@/lib/mock-data/catalog";

// Categories page body (ROADMAP.md §16 phase 7k): a rail of main categories on the left, the
// picked one's sub-categories as round tiles on the right, then its products underneath.
// Two panes that each scroll is the pattern the big shopping apps share; the look here is
// GRAPPlive's own (brand orange, our own "Hot" tag, our labels), per AGENTS.md §29.

const mainIcons: Record<ProductCategory, Icon> = {
  women: IconHanger,
  men: IconShirt,
  children: IconMoodKid,
  fashion: IconShoppingBag,
  phones: IconDeviceMobile,
  electronics: IconBolt,
  home: IconToolsKitchen2,
  beauty: IconSparkles,
  accessories: IconDiamond,
};

type RailId = typeof FEATURED_ID | ProductCategory;

function Tile({ entry }: { entry: CategoryEntry }) {
  const TileIcon = mainIcons[entry.mainId];
  return (
    <Link
      href={`/category/${entry.mainId}?sub=${entry.slug}`}
      className="relative flex flex-col items-center gap-1 rounded-lg py-1 text-center transition-transform active:scale-95"
    >
      <span className="relative w-14 h-14 rounded-full bg-gl-brand-soft-bg text-gl-brand flex items-center justify-center overflow-hidden">
        {entry.imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.imageSrc} alt="" className="w-full h-full object-cover" />
        ) : (
          <TileIcon size={26} aria-hidden="true" />
        )}
      </span>
      {entry.hot ? (
        <span className="absolute top-0 right-1 rounded-full bg-gl-brand px-1.5 text-xs font-semibold leading-4 text-white">
          Hot
        </span>
      ) : null}
      <span className="text-xs leading-4 text-gl-text break-words">{entry.label}</span>
    </Link>
  );
}

export function CategoryBrowser() {
  const [activeId, setActiveId] = useState<RailId>(FEATURED_ID);
  const paneRef = useRef<HTMLDivElement>(null);

  const entries = useMemo(
    () => (activeId === FEATURED_ID ? getFeaturedEntries() : getEntriesFor(activeId)),
    [activeId],
  );
  const products = useMemo(
    () =>
      activeId === FEATURED_ID
        ? catalogProducts
        : catalogProducts.filter((p) => p.category === activeId),
    [activeId],
  );
  const activeLabel =
    activeId === FEATURED_ID
      ? "Popular right now"
      : (categoryTree.find((m) => m.id === activeId)?.label ?? "");

  const pick = (id: RailId) => {
    setActiveId(id);
    paneRef.current?.scrollTo({ top: 0 });
  };

  const railItems: { id: RailId; label: string }[] = [
    { id: FEATURED_ID, label: "Featured" },
    ...categoryTree.map((m) => ({ id: m.id as RailId, label: m.label })),
  ];

  return (
    // Header is 60px and the tab bar 63px, so the two panes take what is left.
    <div className="flex h-[calc(100dvh-60px-64px)]">
      <div
        role="tablist"
        aria-label="Main categories"
        aria-orientation="vertical"
        className="w-[88px] shrink-0 overflow-y-auto bg-gl-bg-muted"
      >
        {railItems.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`cat-tab-${item.id}`}
              aria-selected={isActive}
              aria-controls="cat-panel"
              onClick={() => pick(item.id)}
              className={`relative w-full min-h-12 px-2.5 py-3 text-left text-[13px] leading-4 transition-colors ${
                isActive
                  ? "bg-white font-semibold text-gl-text"
                  : "text-gl-text-secondary active:bg-gl-border"
              }`}
            >
              {isActive ? (
                <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-gl-brand" aria-hidden="true" />
              ) : null}
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        ref={paneRef}
        role="tabpanel"
        id="cat-panel"
        aria-labelledby={`cat-tab-${activeId}`}
        className="flex-1 min-w-0 overflow-y-auto bg-white pb-4"
      >
        <h1 className="px-3 pt-3 pb-1 text-[14px] font-semibold text-gl-text">{activeLabel}</h1>

        <div className="grid grid-cols-3 gap-x-1 gap-y-2 px-2 pb-3">
          {activeId !== FEATURED_ID ? (
            <Link
              href={`/category/${activeId}`}
              className="flex flex-col items-center gap-1 rounded-lg py-1 text-center transition-transform active:scale-95"
            >
              <span className="w-14 h-14 rounded-full bg-gl-bg-muted text-gl-text-secondary flex items-center justify-center">
                <IconLayoutGrid size={24} aria-hidden="true" />
              </span>
              <span className="text-xs leading-4 text-gl-text">View all</span>
            </Link>
          ) : null}
          {entries.map((entry) => (
            <Tile key={entry.slug} entry={entry} />
          ))}
        </div>

        <h2 className="px-3 pb-2 text-[14px] font-semibold text-gl-text">
          {activeId === FEATURED_ID ? "Trending items" : `${activeLabel} items`}
        </h2>
        {products.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-gl-text-secondary">
            No products in this category yet.
          </p>
        ) : (
          <PagedProductGrid
            key={activeId}
            products={products}
            gridClassName="grid grid-cols-2 gap-2 px-2"
          />
        )}
      </div>
    </div>
  );
}
