"use client";

import { accountOf } from "@/lib/sales/book";
import { roundMoney } from "@/lib/money";
import { useMemo, useState } from "react";
import { IconMinus, IconPlus, IconSearch, IconX } from "@tabler/icons-react";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { ghs, itemKeyFor, paymentLabels, PAYMENTS, SOURCES, sourceLabels } from "@/lib/sales/rules";
import type { SaleEntry, SalePayment, SaleSource } from "@/lib/sales/types";
import { salesErrorText } from "./errors";

type ListItem = { key: string; name: string; price: number; stock?: number; quick: boolean };
type CartLine = { itemKey: string; name: string; listPrice: number; price: string; quantity: number; stock?: number };

const chip = (on: boolean) =>
  `px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
    on ? "bg-gl-brand text-white border-gl-brand" : "bg-white text-gl-text border-gl-border-strong active:bg-gl-bg-muted"
  }`;

// Fast entry: tap items from the shop's list, set payment and where it was sold,
// save. `replaces` is the earlier sale (from a closed day) this one puts right.
export function SaleComposer({ replaces, onSaved }: { replaces?: SaleEntry; onSaved?: () => void }) {
  const { sellerId } = useShopOperator();
  const products = useCatalogStore((s) => s.products);
  const quickItems = useSalesBookStore((s) => s.quickItems);
  const recordSale = useSalesBookStore((s) => s.recordSale);
  const addQuickItem = useSalesBookStore((s) => s.addQuickItem);

  const [cart, setCart] = useState<CartLine[]>(() =>
    replaces
      ? replaces.lines.map((l) => ({
          itemKey: l.itemKey,
          name: l.name,
          listPrice: l.listPriceGHS,
          price: String(l.unitPriceGHS),
          quantity: l.quantity,
        }))
      : []
  );
  const [payment, setPayment] = useState<SalePayment>(replaces?.payment ?? "cash");
  const [source, setSource] = useState<SaleSource>(replaces?.source ?? "in_person");
  const [cashTaken, setCashTaken] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [adding, setAdding] = useState(false);
  const [qiName, setQiName] = useState("");
  const [qiPrice, setQiPrice] = useState("");
  const [qiStock, setQiStock] = useState("");
  const [qiError, setQiError] = useState("");

  const items: ListItem[] = useMemo(
    () =>
      [
        ...products
          .filter((p) => p.sellerId === accountOf(sellerId) && p.status !== "draft")
          .map((p) => ({ key: itemKeyFor.product(p.id), name: p.name, price: p.priceGHS, stock: p.stockCount, quick: false })),
        ...quickItems
          .filter((q) => q.sellerId === sellerId && !q.archived)
          .map((q) => ({ key: itemKeyFor.quick(q.id), name: q.name, price: q.priceGHS, stock: q.stockCount, quick: true })),
      ].sort((a, b) => a.name.localeCompare(b.name)),
    [products, quickItems, sellerId]
  );
  const shown = search.trim() ? items.filter((i) => i.name.toLowerCase().includes(search.trim().toLowerCase())) : items;

  const add = (item: ListItem) => {
    setSaved("");
    setError("");
    setCart((c) => {
      const existing = c.find((l) => l.itemKey === item.key);
      if (existing) return c.map((l) => (l.itemKey === item.key ? { ...l, quantity: l.quantity + 1 } : l));
      return [...c, { itemKey: item.key, name: item.name, listPrice: item.price, price: String(item.price), quantity: 1, stock: item.stock }];
    });
  };
  const setQty = (key: string, quantity: number) =>
    setCart((c) => (quantity < 1 ? c.filter((l) => l.itemKey !== key) : c.map((l) => (l.itemKey === key ? { ...l, quantity } : l))));
  const setPrice = (key: string, price: string) => setCart((c) => c.map((l) => (l.itemKey === key ? { ...l, price } : l)));

  const prices = cart.map((l) => Number(l.price));
  const badPrice = prices.some((p) => !Number.isFinite(p) || p < 0) || cart.some((l) => l.price.trim() === "");
  const total = badPrice ? 0 : roundMoney(cart.reduce((s, l, i) => s + l.quantity * prices[i], 0));

  const save = () => {
    if (badPrice) {
      setError("Check the prices.");
      return;
    }
    const result = recordSale({
      lines: cart.map((l, i) => ({ itemKey: l.itemKey, quantity: l.quantity, unitPriceGHS: prices[i] })),
      payment,
      source,
      ...(replaces ? { replacesEntryId: replaces.id, cashTakenToday: cashTaken, customerId: replaces.customerId } : {}),
    });
    if (!result.ok) {
      setError(salesErrorText[result.error]);
      return;
    }
    setCart([]);
    setError("");
    setSaved(`Saved ${ghs(total)}`);
    onSaved?.();
  };

  const saveQuickItem = () => {
    const price = Number(qiPrice);
    const stock = qiStock.trim() === "" ? undefined : Number(qiStock);
    const result = addQuickItem({ name: qiName, priceGHS: price, ...(stock !== undefined ? { stockCount: stock } : {}) });
    if (!result.ok) {
      setQiError(salesErrorText[result.error]);
      return;
    }
    // It goes straight into the sale being built.
    setSaved("");
    setCart((c) => [...c, { itemKey: itemKeyFor.quick(result.id), name: qiName.trim().replace(/\s+/g, " "), listPrice: price, price: String(price), quantity: 1, stock }]);
    setAdding(false);
    setQiName("");
    setQiPrice("");
    setQiStock("");
    setQiError("");
  };

  return (
    <div>
      <div className="px-3 md:px-5">
        <div className="flex items-center gap-2 border border-gl-border-strong rounded-lg px-3 mb-2">
          <IconSearch size={16} className="text-gl-text-muted shrink-0" aria-hidden="true" />
          <label htmlFor="item-search" className="sr-only">
            Search items
          </label>
          <input
            id="item-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items"
            className="w-full py-2 outline-none text-gl-text bg-transparent"
          />
        </div>

        {items.length === 0 && !adding && (
          <p className="text-xs text-gl-text-secondary mb-2">
            Your list is empty. Add the things you sell as a quick item (name and price once, then one tap each time).
          </p>
        )}

        <ul className="space-y-1.5 mb-2">
          {shown.map((item) => {
            const inCart = cart.find((l) => l.itemKey === item.key);
            return (
              <li key={item.key}>
                <button
                  onClick={() => add(item)}
                  className="w-full min-h-[48px] flex items-center justify-between gap-2 border border-gl-border rounded-lg px-3 text-left active:bg-gl-bg-muted transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-gl-text truncate">{item.name}</span>
                    <span className="block text-xs text-gl-text-secondary">
                      {ghs(item.price)}
                      {item.stock !== undefined && ` · ${item.stock <= 0 ? "none in stock" : `${item.stock} in stock`}`}
                      {item.quick && " · quick item"}
                    </span>
                  </span>
                  {inCart ? (
                    <span className="shrink-0 text-xs font-semibold text-gl-brand">×{inCart.quantity}</span>
                  ) : (
                    <IconPlus size={16} className="text-gl-text-secondary shrink-0" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
          {shown.length === 0 && items.length > 0 && <li className="text-xs text-gl-text-secondary py-2">Nothing matches &quot;{search}&quot;.</li>}
        </ul>

        {adding ? (
          <div className="border border-gl-border rounded-lg p-3 mb-2">
            <h3 className="text-xs font-semibold text-gl-text mb-2">New quick item</h3>
            <label htmlFor="qi-name" className="block text-xs text-gl-text-secondary mb-0.5">
              Name
            </label>
            <input id="qi-name" value={qiName} onChange={(e) => setQiName(e.target.value)} maxLength={60} className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none mb-2 focus:border-gl-brand" />
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div>
                <label htmlFor="qi-price" className="block text-xs text-gl-text-secondary mb-0.5">
                  Price (GHS)
                </label>
                <input id="qi-price" inputMode="decimal" value={qiPrice} onChange={(e) => setQiPrice(e.target.value)} className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none focus:border-gl-brand" />
              </div>
              <div>
                <label htmlFor="qi-stock" className="block text-xs text-gl-text-secondary mb-0.5">
                  In stock (optional)
                </label>
                <input id="qi-stock" inputMode="numeric" value={qiStock} onChange={(e) => setQiStock(e.target.value)} className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-gl-text outline-none focus:border-gl-brand" />
              </div>
            </div>
            {qiError && (
              <p className="text-xs text-gl-red mb-2" role="alert">
                {qiError}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={saveQuickItem} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold active:opacity-80">
                Add and put in this sale
              </button>
              <button
                onClick={() => {
                  setAdding(false);
                  setQiError("");
                }}
                className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="w-full border border-dashed border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted mb-2">
            + New quick item
          </button>
        )}
      </div>

      {/* The sale being built stays at the bottom of the screen while the list scrolls. */}
      <section aria-label="This sale" className="sticky bottom-0 bg-white border-t border-gl-border px-3 md:px-5 pt-2.5 pb-3 max-h-[60dvh] overflow-y-auto">
        {saved && cart.length === 0 && (
          <p className="text-xs font-semibold text-gl-green mb-1" role="status">
            {saved}
          </p>
        )}
        {replaces && cart.length > 0 && <p className="text-xs text-gl-text-secondary mb-1">This puts right an earlier sale. Its money was already counted, so it stays out of today&apos;s sales and till.</p>}
        {cart.length === 0 ? (
          <p className="text-xs text-gl-text-secondary">Tap items above to start a sale.</p>
        ) : (
          <>
            <ul className="space-y-2 mb-2">
              {cart.map((l) => {
                const short = l.stock !== undefined && l.quantity > l.stock;
                return (
                  <li key={l.itemKey}>
                    <div className="flex items-center gap-2">
                      <span className="flex-1 min-w-0 text-xs font-semibold text-gl-text truncate">{l.name}</span>
                      <button onClick={() => setQty(l.itemKey, l.quantity - 1)} aria-label={`One less ${l.name}`} className="w-9 h-9 rounded-lg border border-gl-border-strong flex items-center justify-center active:bg-gl-bg-muted">
                        {l.quantity === 1 ? <IconX size={14} aria-hidden="true" /> : <IconMinus size={14} aria-hidden="true" />}
                      </button>
                      <span className="w-6 text-center text-xs font-semibold text-gl-text" aria-label={`${l.quantity} of ${l.name}`}>
                        {l.quantity}
                      </span>
                      <button onClick={() => setQty(l.itemKey, l.quantity + 1)} aria-label={`One more ${l.name}`} className="w-9 h-9 rounded-lg border border-gl-border-strong flex items-center justify-center active:bg-gl-bg-muted">
                        <IconPlus size={14} aria-hidden="true" />
                      </button>
                      <label className="sr-only" htmlFor={`price-${l.itemKey}`}>
                        Price of {l.name} (GHS)
                      </label>
                      <input
                        id={`price-${l.itemKey}`}
                        inputMode="decimal"
                        value={l.price}
                        onChange={(e) => setPrice(l.itemKey, e.target.value)}
                        className="w-[72px] border border-gl-border-strong rounded-lg px-2 py-1.5 text-gl-text outline-none focus:border-gl-brand text-right"
                      />
                    </div>
                    {Number(l.price) !== l.listPrice && Number.isFinite(Number(l.price)) && <p className="text-xs text-gl-text-secondary text-right">Price on the list: {ghs(l.listPrice)}</p>}
                    {short && <p className="text-xs text-gl-amber">Only {l.stock} in stock. It will be recorded anyway.</p>}
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap gap-1.5 mb-1.5" role="group" aria-label="Paid with">
              {(replaces?.customerId ? [...PAYMENTS, "owing" as const] : PAYMENTS).map((p) => (
                <button key={p} onClick={() => setPayment(p)} aria-pressed={payment === p} className={chip(payment === p)}>
                  {paymentLabels[p]}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Where it was sold">
              {SOURCES.map((s) => (
                <button key={s} onClick={() => setSource(s)} aria-pressed={source === s} className={chip(source === s)}>
                  {sourceLabels[s]}
                </button>
              ))}
            </div>
            {error && (
              <p className="text-xs text-gl-red mb-1.5" role="alert">
                {error}
              </p>
            )}
            {replaces && payment === "cash" && (
              <label className="flex items-start gap-2 text-xs text-gl-text mb-1.5">
                <input type="checkbox" checked={cashTaken} onChange={(e) => setCashTaken(e.target.checked)} className="mt-0.5" />
                <span>The customer paid this cash into the till today</span>
              </label>
            )}
            <button onClick={save} className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold active:opacity-80">
              {replaces ? "Save the right sale" : "Save sale"} · {ghs(total)}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
