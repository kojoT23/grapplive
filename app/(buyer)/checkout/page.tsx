"use client";

import { HomeLocationButton } from "../home/HomeLocationButton";
import { formatMoney } from "@/lib/money";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconLink } from "@tabler/icons-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { useDeliveryDetailsForm } from "@/lib/hooks/useDeliveryDetailsForm";
import { StartShopping } from "@/components/shop/StartShopping";
import { DeliveryDetailsForm } from "@/components/checkout/DeliveryDetailsForm";
import { useLocationStore } from "@/lib/store/useLocationStore";
import { useOrdersStore, type NewOrderGroupInput } from "@/lib/store/useOrdersStore";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import type { CatalogProduct } from "@/lib/mock-data/catalog";
import type { PaymentMethod } from "@/lib/mock-data/orders";
import { deliveryFeeFor } from "@/lib/mock-data/deliveryFees";
import { usePricingStore } from "@/lib/store/usePricingStore";
import { useNow } from "@/lib/hooks/useNow";
import { useOffersStore } from "@/lib/store/useOffersStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { lineUnitPrice } from "@/lib/offers/rules";
import { bargainSavingGHS, escrowLine, payButtonLabel } from "@/lib/checkout/labels";
import { MOMO_NETWORKS } from "@/lib/checkout/momoNetworks";
import { usePaymentPrefsStore } from "@/lib/store/usePaymentPrefsStore";
import { DeliveryDayPicker, completeSlot, type PartialSlot } from "@/components/checkout/DeliveryDayPicker";
import { cartProblems, coverageProblem, freeDeliveryNudges, subtotalsBySeller } from "@/lib/checkout/rules";
import { useShopStatusStore, holidayNow } from "@/lib/store/useShopStatusStore";
import type { Holiday } from "@/lib/seller/storeTools";

function formatGHS(amount: number) {
  return `GHS ${formatMoney(amount)}`;
}

export default function CheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const placeOrder = useOrdersStore((s) => s.placeOrder);
  const [method, setMethod] = useState<PaymentMethod>("instant_confirm");
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const pricing = usePricingStore((s) => s.pricing);
  const INSTANT_CONFIRM_FEE_GHS = pricing.instantConfirmFeeGHS;

  const detailsForm = useDeliveryDetailsForm();
  const areaName = useLocationStore((s) => s.areaName);
  const locationStatus = useLocationStore((s) => s.status);
  const detectLocation = useLocationStore((s) => s.detectLocation);
  const [showFormError, setShowFormError] = useState(false);
  const holidayBySeller = useShopStatusStore((s) => s.holidayBySeller);
  // Scheduled delivery: the day/window the buyer picks, per seller.
  const now = useNow();
  const [slots, setSlots] = useState<Record<string, PartialSlot>>({});
  const [slotErrors, setSlotErrors] = useState<Record<string, boolean>>({});

  // Resolved once, reused both for the on-screen summary and for building
  // the OrderGroups on submit — one source of truth instead of two
  // separate derivations of the same cart.
  // Products come from the live catalog (what sellers have created and edited —
  // prices, stock, scheduled-delivery switch), not the static fixtures, so
  // what's charged here matches what the buyer saw and the seller set.
  const catalogProducts = useCatalogStore((s) => s.products);
  const catalogHasHydrated = useCatalogStore((s) => s.hasHydrated);
  // Agreed prices (phase 7y): a line bought through an accepted offer is charged the agreed
  // price, looked up from the offer itself. A line whose offer ended is charged the listed price
  // and the buyer is told below, so the price never changes silently.
  const offers = useOffersStore((s) => s.offers);
  const markOfferUsed = useOffersStore((s) => s.markUsed);
  const buyerPhone = useAppStore((s) => s.phone);
  const clock = useNow();
  const unitPriceOf = (item: (typeof items)[number], product: CatalogProduct) =>
    lineUnitPrice({ offerId: item.offerId, product, offers, buyerPhone, now: clock });
  // How much an agreed price saved on a line (0 when the line is at the listed price).
  const savingOf = (item: (typeof items)[number], product: CatalogProduct) => {
    const price = unitPriceOf(item, product);
    return price.offerApplied ? bargainSavingGHS(product.priceGHS, price.unitGHS) * item.quantity : 0;
  };
  const momoNetwork = usePaymentPrefsStore((s) => s.momoNetwork);
  const setMomoNetwork = usePaymentPrefsStore((s) => s.setMomoNetwork);

  const lineItems = items
    .map((item) => {
      const product = catalogProducts.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter((row): row is { item: (typeof items)[number]; product: CatalogProduct } => Boolean(row));
  const itemCount = lineItems.reduce((n, { item }) => n + item.quantity, 0);
  const lostOfferNames = lineItems.filter(({ item, product }) => unitPriceOf(item, product).offerLost).map(({ product }) => product.name);

  const subtotal = lineItems.reduce((sum, { item, product }) => sum + unitPriceOf(item, product).unitGHS * item.quantity, 0);

  if (!catalogHasHydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-[12px] text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  if (subtotal === 0) {
    return (
      <StartShopping
        message={
          items.length > 0
            ? "The items in your cart are no longer available."
            : "Your cart is empty — nothing to check out."
        }
        extraAction={
          items.length > 0 ? (
            <button
              onClick={clearCart}
              className="border border-gl-border-strong text-gl-text text-xs font-semibold px-4 py-2 rounded-lg active:bg-gl-bg-muted"
            >
              Clear cart
            </button>
          ) : null
        }
      />
    );
  }

  // Delivery is charged per seller (each ships separately). With Instant Confirm
  // GRAPPlive covers it; with the no-fee options the buyer pays it.
  const sellerSubtotals = subtotalsBySeller(
    lineItems.map(({ item, product }) => ({
      sellerId: product.sellerId,
      unitGHS: unitPriceOf(item, product).unitGHS,
      quantity: item.quantity,
    }))
  );
  const deliveryFees = Object.entries(
    lineItems.reduce<Record<string, string>>((acc, { product }) => {
      acc[product.sellerId] = product.sellerName;
      return acc;
    }, {})
  ).map(([sellerId, sellerName]) => ({
    sellerName,
    ...deliveryFeeFor(method, sellerId, areaName, sellerSubtotals[sellerId] ?? 0),
  }));
  const deliveryTotal = deliveryFees.reduce((sum, f) => sum + f.chargedToBuyerGHS, 0);
  const total =
    subtotal + (method === "instant_confirm" ? INSTANT_CONFIRM_FEE_GHS : 0) + deliveryTotal;

  // Grouped by seller purely for the on-screen summary — with a
  // multi-seller cart, buyers should see which items ship from which
  // seller before paying, which also previews the same split the order
  // will actually settle into.
  const groupedForDisplay = lineItems.reduce<
    Record<string, { sellerName: string; rows: { item: (typeof items)[number]; product: CatalogProduct }[] }>
  >((acc, row) => {
    const key = row.product.sellerId;
    if (!acc[key]) acc[key] = { sellerName: row.product.sellerName, rows: [] };
    acc[key].rows.push(row);
    return acc;
  }, {});

  // Sellers who switched scheduled delivery on for something in this cart: the
  // whole delivery from that seller then happens on a day the buyer picks.
  const scheduledSellers = Object.entries(groupedForDisplay).filter(([, group]) =>
    group.rows.some(({ product }) => product.scheduledDelivery)
  );

  // Things that must be sorted out before paying: items that are gone or short
  // of stock, and a delivery area we can't deliver to (or don't know yet).
  // Shops on holiday right now can't be ordered from.
  const onHoliday: Record<string, Holiday> = {};
  for (const sellerId of Object.keys(holidayBySeller)) {
    const holiday = holidayNow(holidayBySeller, sellerId, now);
    if (holiday) onHoliday[sellerId] = holiday;
  }
  const problems = cartProblems(items, catalogProducts, onHoliday);
  const coverage = coverageProblem(locationStatus, areaName);
  const sellerNames = Object.fromEntries(Object.entries(groupedForDisplay).map(([id, g]) => [id, g.sellerName]));
  const nudges = freeDeliveryNudges(sellerSubtotals, sellerNames, pricing.instantConfirmFreeDeliveryMinGHS);
  const blocked = problems.length > 0 || coverage !== null;

  // What the buyer would pay in total with each option, so the three can be
  // compared side by side before choosing.
  const totalFor = (m: PaymentMethod) =>
    subtotal +
    (m === "instant_confirm" ? INSTANT_CONFIRM_FEE_GHS : 0) +
    Object.keys(sellerNames).reduce(
      (sum, sellerId) => sum + deliveryFeeFor(m, sellerId, areaName, sellerSubtotals[sellerId] ?? 0).chargedToBuyerGHS,
      0
    );

  const scrollToId = (id: string) =>
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });

  const handlePlaceOrder = () => {
    if (blocked) return;
    const cleanDetails = detailsForm.submit();
    const missing = scheduledSellers.filter(([sellerId]) => !completeSlot(slots[sellerId]));
    setSlotErrors(Object.fromEntries(missing.map(([sellerId]) => [sellerId, true])));
    if (!cleanDetails || missing.length > 0) {
      // The messages sit up the page, the button is at the bottom: bring the
      // buyer to the first thing that needs fixing instead of doing nothing.
      setShowFormError(true);
      scrollToId(!cleanDetails ? "delivery-details" : `slot-${missing[0][0]}`);
      return;
    }
    setShowFormError(false);

    setIsPlacingOrder(true);
    setTimeout(() => {
      // Group cart items by seller — each seller becomes one OrderGroup
      // within a single buyer-facing Order (unified cart, split settlement).
      const groupsBySeller = new Map<string, NewOrderGroupInput>();

      lineItems.forEach(({ item, product }) => {
        const orderItem = {
          productId: product.id,
          itemName: product.name,
          quantity: item.quantity,
          priceGHS: unitPriceOf(item, product).unitGHS,
        };

        const existing = groupsBySeller.get(product.sellerId);
        if (existing) {
          existing.items.push(orderItem);
        } else {
          groupsBySeller.set(product.sellerId, {
            sellerId: product.sellerId,
            sellerName: product.sellerName,
            items: [orderItem],
            paymentMethod: method,
          });
        }
      });

      // Attach the chosen delivery day to the sellers that need one.
      groupsBySeller.forEach((group, sellerId) => {
        const slot = scheduledSellers.some(([id]) => id === sellerId) ? completeSlot(slots[sellerId]) : undefined;
        if (slot) group.deliverySlot = slot;
      });

      placeOrder(Array.from(groupsBySeller.values()), cleanDetails);
      // An agreed price is used up by the order it paid for.
      lineItems.forEach(({ item, product }) => {
        if (item.offerId && unitPriceOf(item, product).offerApplied) markOfferUsed(item.offerId);
      });
      clearCart();
      router.push("/checkout/confirmation");
    }, 500);
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-5">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => router.back()} className="active:opacity-60 transition-opacity" aria-label="Back">
          <IconArrowLeft size={16} className="text-gl-text" />
        </button>
        <div>
          <h1 className="text-[14px] font-semibold text-gl-text">Checkout</h1>
          <p className="text-xs text-gl-text-secondary">
            {itemCount} {itemCount === 1 ? "item" : "items"}
            {areaName ? ` · ${areaName}` : ""}
          </p>
        </div>
      </div>

      {problems.length > 0 && (
        <div className="border border-gl-amber rounded-lg p-3 mb-3" role="alert">
          <h2 className="text-xs font-semibold text-gl-text mb-1.5">Fix your cart before you pay</h2>
          {problems.map((problem) => (
            <div key={problem.productId} className="flex items-center justify-between gap-2 py-1">
              <span className="text-xs text-gl-text-secondary">{problem.message}</span>
              <button
                onClick={() =>
                  problem.fixTo === null ? removeItem(problem.productId) : updateQuantity(problem.productId, problem.fixTo)
                }
                className="shrink-0 border border-gl-border-strong rounded-md px-2.5 py-1 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
              >
                {problem.fixTo === null ? "Remove" : `Change to ${problem.fixTo}`}
              </button>
            </div>
          ))}
        </div>
      )}

      {lostOfferNames.length > 0 && (
        <div className="border border-gl-amber rounded-lg p-3 mb-3" role="alert">
          <h2 className="text-xs font-semibold text-gl-text mb-1">Your agreed price ended</h2>
          <p className="text-xs text-gl-text-secondary">
            {lostOfferNames.join(", ")} {lostOfferNames.length > 1 ? "are" : "is"} now at the listed price. An agreed price lasts a day, so make a new offer if you still want to bargain.
          </p>
        </div>
      )}

      {coverage && (
        <div className="border border-gl-amber rounded-lg p-3 mb-3" role="alert">
          <h2 className="text-xs font-semibold text-gl-text mb-1">
            {coverage.kind === "outside" ? "We can't deliver here yet" : "Where should we deliver?"}
          </h2>
          <p className="text-xs text-gl-text-secondary mb-2">{coverage.message}</p>
          {coverage.kind !== "detecting" && (
            <div className="flex gap-2">
              <button
                onClick={detectLocation}
                className="border border-gl-border-strong rounded-md px-2.5 py-1.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
              >
                Use my location
              </button>
              <HomeLocationButton
                text="Choose an area"
                className="border border-gl-border-strong rounded-md px-2.5 py-1.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
              />
            </div>
          )}
        </div>
      )}

      {/* Real item list before payment, grouped by seller so a multi-seller
          cart is legible — this is the moment someone commits real MoMo
          money, and showing exactly what's being paid for (and to whom)
          matters more here than almost anywhere else in the app. */}
      <div className="border border-gl-border rounded-lg p-3 mb-4">
        <h2 className="text-xs font-semibold text-gl-text mb-2">Order summary</h2>
        {Object.entries(groupedForDisplay).map(([sellerId, group], groupIdx) => {
          const nudge = nudges.find((n) => n.sellerId === sellerId);
          return (
            <div key={sellerId} className={groupIdx > 0 ? "mt-3 pt-3 border-t border-gl-bg-muted" : ""}>
              <div className="text-xs font-semibold text-gl-text-secondary uppercase tracking-wide mb-1.5">
                From {group.sellerName}
              </div>
              <div className="divide-y divide-gl-bg-muted">
                {group.rows.map(({ item, product }) => (
                  <div key={product.id} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0">
                    <div className="relative w-9 h-9 rounded-md shrink-0 overflow-hidden gl-shimmer">
                      {product.images?.[0] ? (
                        <Image src={product.images[0]} alt="" fill sizes="36px" className="object-cover" unoptimized />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block text-xs text-gl-text-secondary truncate">
                          {product.name}
                          {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                        </span>
                        {savingOf(item, product) > 0 && (
                          <span className="block text-xs text-gl-green-soft-text">
                            Agreed price · you save {formatGHS(savingOf(item, product))}
                          </span>
                        )}
                      </span>
                      <span className="text-xs font-medium text-gl-text shrink-0">
                        {formatGHS(unitPriceOf(item, product).unitGHS * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {nudge && (
                <p className="text-xs text-gl-brand-soft-text bg-gl-brand-soft-bg rounded-md px-2 py-1.5 mt-2">
                  Add {formatGHS(nudge.remainingGHS)} more from {nudge.sellerName} for free delivery with Instant Confirm.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div id="delivery-details">
        <DeliveryDetailsForm form={detailsForm} showVoiceSoon />
      </div>

      {scheduledSellers.map(([sellerId, group]) => (
        <div key={sellerId} id={`slot-${sellerId}`}>
          <DeliveryDayPicker
            sellerName={group.sellerName}
            value={slots[sellerId] ?? {}}
            nowMs={now}
            error={slotErrors[sellerId]}
            onChange={(next) => {
              setSlots((prev) => ({ ...prev, [sellerId]: next }));
              setSlotErrors((prev) => ({ ...prev, [sellerId]: false }));
            }}
          />
        </div>
      ))}

      <h2 id="payment-heading" className="text-[12px] font-semibold text-gl-text mb-2">
        How do you want to pay?
      </h2>

      <div role="radiogroup" aria-labelledby="payment-heading">
        <button
          role="radio"
          aria-checked={method === "instant_confirm"}
          onClick={() => setMethod("instant_confirm")}
          className={`w-full text-left border rounded-lg p-3 mb-2.5 transition-colors ${
            method === "instant_confirm" ? "border-[1.5px] border-gl-brand" : "border-gl-border-strong"
          }`}
        >
          <div className="flex justify-between items-start mb-1">
            <span className="text-[12px] font-semibold text-gl-text">Instant Confirm</span>
            <span className="bg-gl-brand-soft-bg text-gl-brand-soft-text text-xs font-semibold px-1.5 py-0.5 rounded">
              RECOMMENDED
            </span>
          </div>
          <p className="text-xs text-gl-text-secondary mb-1.5">
            Approve with your MoMo PIN — order starts right away, no waiting on the seller. GRAPPlive holds your payment
            until your order is delivered, and you can report a problem if it isn&apos;t right.
          </p>
          <div className="text-xs font-semibold text-gl-text">
            +{formatGHS(INSTANT_CONFIRM_FEE_GHS)} fee · delivery included on{" "}
            {formatGHS(pricing.instantConfirmFreeDeliveryMinGHS)}+ per seller
          </div>
          <div className="text-xs text-gl-text-secondary mt-0.5">
            You&apos;d pay {formatGHS(totalFor("instant_confirm"))} in total
          </div>
        </button>

        {method === "instant_confirm" && (
          <div className="border border-gl-border rounded-lg p-3 mb-2.5" role="radiogroup" aria-label="Mobile money network">
            <div className="text-xs font-semibold text-gl-text mb-1.5">Approve with</div>
            <div className="flex flex-wrap gap-2">
              {MOMO_NETWORKS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="radio"
                  aria-checked={momoNetwork === n.id}
                  onClick={() => setMomoNetwork(n.id)}
                  className={`min-h-10 px-3 rounded-full text-xs font-semibold border transition-colors ${
                    momoNetwork === n.id ? "bg-gl-brand text-white border-gl-brand" : "border-gl-border-strong text-gl-text active:bg-gl-bg-muted"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gl-text-secondary mt-1.5">
              {buyerPhone ? `You'll approve on ${buyerPhone}.` : "You'll approve on your account's mobile number."}
            </p>
          </div>
        )}

        <button
          role="radio"
          aria-checked={method === "direct_momo"}
          onClick={() => setMethod("direct_momo")}
          className={`w-full text-left border rounded-lg p-3 mb-2.5 transition-colors ${
            method === "direct_momo" ? "border-[1.5px] border-gl-brand" : "border-gl-border-strong"
          }`}
        >
          <div className="text-[12px] font-semibold text-gl-text mb-1">Direct MoMo</div>
          <p className="text-xs text-gl-text-secondary mb-1.5">
            You send the money to the seller yourself after ordering, then tap &ldquo;I&apos;ve paid&rdquo;. The seller
            confirms when they see it, which may take a few hours. If the order is cancelled, the seller refunds you, and
            you can still report a problem.
          </p>
          <div className="text-xs font-semibold text-gl-text">No fee · you pay delivery</div>
          <div className="text-xs text-gl-text-secondary mt-0.5">
            You&apos;d pay {formatGHS(totalFor("direct_momo"))} in total
          </div>
        </button>

        <button
          role="radio"
          aria-checked={method === "cash_on_delivery"}
          onClick={() => setMethod("cash_on_delivery")}
          className={`w-full text-left border rounded-lg p-3 mb-4 transition-colors ${
            method === "cash_on_delivery" ? "border-[1.5px] border-gl-brand" : "border-gl-border-strong"
          }`}
        >
          <div className="text-[12px] font-semibold text-gl-text mb-1">Cash on delivery</div>
          <p className="text-xs text-gl-text-secondary mb-1.5">
            You pay nothing until your order arrives. Pay the rider in cash then — have the exact amount ready.
          </p>
          <div className="text-xs font-semibold text-gl-text">No fee · you pay delivery</div>
          <div className="text-xs text-gl-text-secondary mt-0.5">
            You&apos;d pay {formatGHS(totalFor("cash_on_delivery"))} in total
          </div>
        </button>
      </div>

      {/* "Pay For Me" (blueprint Figure 1): a payment link someone else can open and pay. That
          takes a server (the roadmap lists payment links under "waits for the backend"), so it
          is shown as coming soon and does nothing yet. */}
      <div className="border border-dashed border-gl-border-strong rounded-lg p-3 mb-4 flex items-start gap-2.5" aria-disabled="true">
        <IconLink size={16} className="text-gl-text-secondary shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-gl-text-secondary">Pay For Me link</div>
          <div className="text-xs text-gl-text-secondary">
            Let a partner, parent or boss pay for this order from their own mobile money, through a link on WhatsApp or SMS.
          </div>
        </div>
        <span className="text-xs bg-gl-bg-muted text-gl-text-secondary rounded px-1.5 py-0.5 shrink-0">Soon</span>
      </div>

      {/* Subtotal/fee/total breakdown, reactive to the payment method
          chosen above — previously the fee only appeared as a single line
          inside the Instant Confirm card, with no final breakdown showing
          how it rolled into the total before the pay button. */}
      <div className="border border-gl-border rounded-lg p-3 mb-4">
        <div className="flex justify-between text-xs text-gl-text-secondary mb-1">
          <span>Subtotal</span>
          <span>{formatGHS(subtotal)}</span>
        </div>
        {method === "instant_confirm" && (
          <div className="flex justify-between text-xs text-gl-text-secondary mb-1">
            <span>Instant Confirm fee</span>
            <span>{formatGHS(INSTANT_CONFIRM_FEE_GHS)}</span>
          </div>
        )}
        {deliveryFees.map((f) => (
          <div key={f.sellerName} className="flex justify-between text-xs text-gl-text-secondary mb-1">
            <span>{deliveryFees.length > 1 ? `Delivery · ${f.sellerName}` : "Delivery"}</span>
            <span>{f.chargedToBuyerGHS > 0 ? formatGHS(f.chargedToBuyerGHS) : "Included"}</span>
          </div>
        ))}
        <div className="flex justify-between text-[12px] font-semibold text-gl-text pt-1.5 border-t border-gl-bg-muted mt-1.5">
          <span>Total</span>
          <span>{formatGHS(total)}</span>
        </div>
      </div>

      {showFormError && (
        <p className="text-xs text-gl-red mb-2" role="alert">
          Some details need your attention — we&apos;ve taken you to them.
        </p>
      )}

      <button
        onClick={handlePlaceOrder}
        disabled={isPlacingOrder || blocked}
        className="w-full bg-gl-brand disabled:opacity-60 text-white rounded-lg py-2.5 text-[13px] font-semibold active:opacity-80 transition-opacity"
      >
        {payButtonLabel(method, formatGHS(total), isPlacingOrder)}
      </button>
      {escrowLine(method) && <p className="text-xs text-gl-text-secondary text-center mt-2">{escrowLine(method)}</p>}
      {blocked && (
        <p className="text-xs text-gl-text-secondary text-center mt-2">
          Sort out the notice above first, then you can continue.
        </p>
      )}
    </div>
  );
}
