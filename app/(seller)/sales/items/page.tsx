"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { NewItems } from "@/components/till/NewItems";
import { useTillShop } from "@/components/till/shared";
import { WriteOff } from "@/components/till/WriteOff";
import { ItemPhoto } from "@/components/till/ItemPhoto";
import { Restock } from "@/components/till/Restock";
import { salesErrorText } from "@/components/sales/errors";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { actorLabel, ghs } from "@/lib/sales/rules";
import type { QuickItem } from "@/lib/sales/types";
import { formatMoney } from "@/lib/money";
import { formatWhen } from "@/lib/utils/formatWhen";

const field = "w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none focus:border-gl-brand";

function ItemCard({ item }: { item: QuickItem }) {
  const updateQuickItem = useSalesBookStore((s) => s.updateQuickItem);
  const archiveQuickItem = useSalesBookStore((s) => s.archiveQuickItem);
  const [mode, setMode] = useState<"view" | "edit" | "archive" | "restock" | "writeoff">("view");
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(String(item.priceGHS));
  const [stock, setStock] = useState(item.stockCount === undefined ? "" : String(item.stockCount));
  const [cost, setCost] = useState("");
  const [error, setError] = useState("");

  // Start from the item as it is now: sales and restocks change it behind this form.
  const edit = () => {
    setName(item.name);
    setPrice(String(item.priceGHS));
    setStock(item.stockCount === undefined ? "" : String(item.stockCount));
    setCost(item.costGHS === undefined ? "" : String(item.costGHS));
    setError("");
    setMode("edit");
  };

  const save = () => {
    const result = updateQuickItem(item.id, {
      name,
      priceGHS: Number(price),
      // Left empty: stock stays as it is (or stays untracked).
      ...(stock.trim() === "" ? {} : { stockCount: Number(stock) }),
      ...(cost.trim() === "" ? {} : { costGHS: Number(cost) }),
    });
    if (!result.ok) {
      setError(salesErrorText[result.error]);
      return;
    }
    setError("");
    setMode("view");
  };

  return (
    <li className="border border-gl-border rounded-lg px-3 py-2.5">
      {mode === "edit" ? (
        <div>
          <label htmlFor={`n-${item.id}`} className="block text-xs text-gl-text-secondary mb-0.5">
            Name
          </label>
          <input id={`n-${item.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={`${field} mb-2`} />
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div>
              <label htmlFor={`p-${item.id}`} className="block text-xs text-gl-text-secondary mb-0.5">
                Price (GHS)
              </label>
              <input id={`p-${item.id}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor={`s-${item.id}`} className="block text-xs text-gl-text-secondary mb-0.5">
                In stock now
              </label>
              <input id={`s-${item.id}`} inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} placeholder={item.stockCount === undefined ? "Not counted" : ""} className={field} />
            </div>
          </div>
          <label htmlFor={`c-${item.id}`} className="block text-xs text-gl-text-secondary mb-0.5">
            Cost of one (GHS, optional)
          </label>
          <input id={`c-${item.id}`} inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className={`${field} mb-2`} />
          {error && (
            <p className="text-xs text-gl-red mb-2" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={save} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80">
              Save
            </button>
            <button
              onClick={() => {
                setMode("view");
                setError("");
              }}
              className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-gl-text min-w-0 truncate">{item.name}</p>
            <p className="text-xs font-semibold text-gl-text shrink-0">{ghs(item.priceGHS)}</p>
          </div>
          <p className="text-xs text-gl-text-secondary">{item.stockCount === undefined ? "Stock not counted" : `${item.stockCount} in stock`}
            {item.costGHS !== undefined && ` · costs GHS ${formatMoney(item.costGHS)}`}
          </p>
          <ItemPhoto itemId={item.id} name={item.name} />
          {mode === "archive" ? (
            <div className="mt-1.5">
              <p className="text-xs text-gl-text mb-1.5">Stop selling {item.name}? It stays in past sales and reports.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const r = archiveQuickItem(item.id);
                    if (!r.ok) setError(salesErrorText[r.error]);
                  }}
                  className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80"
                >
                  Yes, stop selling it
                </button>
                <button onClick={() => setMode("view")} className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
                  Keep
                </button>
              </div>
              {error && (
                <p className="text-xs text-gl-red mt-1.5" role="alert">
                  {error}
                </p>
              )}
            </div>
          ) : mode === "writeoff" ? (
            <WriteOff item={item} onDone={() => setMode("view")} />
          ) : mode === "restock" ? (
            <Restock item={item} onDone={() => setMode("view")} />
          ) : (
            <div className="flex gap-4 mt-1">
              <button onClick={() => setMode("restock")} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
                Restock
              </button>
              {!!item.stockCount && (
                <button onClick={() => setMode("writeoff")} className="text-xs font-semibold text-gl-text-secondary py-1 active:opacity-60">
                  Remove stock
                </button>
              )}
              <button onClick={edit} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
                Edit
              </button>
              <button onClick={() => setMode("archive")} className="text-xs font-semibold text-gl-brand py-1 active:opacity-60">
                Stop selling
              </button>
            </div>
          )}
        </>
      )}
    </li>
  );
}

// The owner's list of quick items: things sold in the shop but not online. They
// can be re-priced, restocked or retired here; nothing is ever deleted.
export default function QuickItemsPage() {
  const { isChecking } = useRequireAuth("sell");
  const { sellerId } = useShopOperator();
  const { walkIn } = useTillShop();
  const hydrated = useSalesBookStore((s) => s.hasHydrated);
  const quickItems = useSalesBookStore((s) => s.quickItems);
  const active = useMemo(() => quickItems.filter((q) => q.sellerId === sellerId && !q.archived).sort((a, b) => a.name.localeCompare(b.name)), [quickItems, sellerId]);
  const retired = useMemo(() => quickItems.filter((q) => q.sellerId === sellerId && q.archived), [quickItems, sellerId]);

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
        <Link href={walkIn ? "/dashboard" : "/sales"} aria-label="Back" className="active:opacity-60">
          <IconArrowLeft size={16} className="text-gl-text" />
        </Link>
        <h1 className="text-[14px] font-semibold text-gl-text">{walkIn ? "My items" : "Quick items"}</h1>
      </div>
      {walkIn && <NewItems />}
      {walkIn ? (
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2.5">
          The things you sell in your shop. Buyers never see them. Add more while selling.
        </p>
      ) : (
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary mb-2.5">
          Things you sell in the shop but not online. Buyers never see them. Your online products are managed under{" "}
          <Link href="/products" className="font-semibold text-gl-brand">
            Products
          </Link>
          . Add a new quick item from the sales book.
        </p>
      )}
      <div className="px-3 md:px-5">
        {active.length === 0 ? (
          <p className="text-xs text-gl-text-secondary">No quick items yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {active.map((q) => (
              <ItemCard key={q.id} item={q} />
            ))}
          </ul>
        )}
        {retired.length > 0 && (
          <section className="border border-gl-border rounded-lg p-3 mt-3" aria-label="No longer sold">
            <h2 className="text-xs font-semibold text-gl-text mb-1">No longer sold</h2>
            <ul>
              {retired.map((q) => (
                <li key={q.id} className="text-xs text-gl-text-secondary py-0.5">
                  {q.name}: stopped {q.archived && `${formatWhen(q.archived.at)} by ${actorLabel(q.archived.by)}`}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
