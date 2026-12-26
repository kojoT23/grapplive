"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconArrowLeft, IconCheck, IconCopy, IconShare } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { useOrdersStore } from "@/lib/store/useOrdersStore";
import { changeShopHandle, currentHandleOf, handleOwners } from "@/lib/seller/shopHandle";
import { handleProblem, handleProblemText, handleTaken, normalizeHandle, suggestHandle, uniqueHandle } from "@/lib/seller/handle";
import { ordersBySource, referralLabels, REFERRAL_SOURCES, shopLink, type ReferralSource } from "@/lib/seller/referral";
import { whatsappLink } from "@/lib/sales/till";
import { ShopQrCard } from "@/components/seller/ShopQrCard";
import { getSellerById } from "@/lib/mock-data/sellers";
import { ghs } from "@/lib/sales/rules";

const subscribe = () => () => {};
const useOrigin = () =>
  useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => ""
  );

// The platforms a seller puts a link on. Each gets its own tag, so the numbers below
// can say which one brings orders.
const PLATFORM_TAGS: ReferralSource[] = REFERRAL_SOURCES.filter((s) => s !== "other");

// A seller's shop link and where their orders come from (ROADMAP.md §16 phase 6b).
export default function ShareShopPage() {
  const { isChecking } = useRequireAuth("sell");
  const origin = useOrigin();
  const phone = useAppStore((s) => s.phone);
  const hydrated = useSellerIdentityStore((s) => s.hasHydrated);
  const identities = useSellerIdentityStore((s) => s.identitiesByPhone);
  const orders = useOrdersStore((s) => s.orders);
  const identity = phone ? identities[phone] : undefined;

  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState("");

  if (isChecking || !hydrated) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-xs text-gl-text-secondary">Loading…</div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-2 px-3 md:px-5 pt-3.5 pb-2">
      <Link href="/storefront" aria-label="Back to my storefront" className="active:opacity-60">
        <IconArrowLeft size={16} className="text-gl-text" />
      </Link>
      <h1 className="text-[14px] font-semibold text-gl-text">Share your shop</h1>
    </div>
  );

  if (!identity) {
    return (
      <div>
        {header}
        <p className="px-3 md:px-5 text-xs text-gl-text-secondary">Finish setting up your shop first, then you can choose a link.</p>
      </div>
    );
  }

  const owners = handleOwners(Object.values(identities));
  const handle = currentHandleOf(identity);
  const showForm = editing || !handle;
  const typed = normalizeHandle(value);
  const problem = typed === "" ? null : handleProblem(typed);
  const taken = typed !== "" && !problem && typed !== handle && handleTaken(typed, owners, identity.id);
  const suggestion = uniqueHandle(suggestHandle(identity.name), owners, identity.id);
  const host = origin.replace(/^https?:\/\//, "");
  const bySource = ordersBySource(orders, identity.id);
  const publicPageExists = !!getSellerById(identity.id);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? "" : c)), 2000);
    } catch {
      // Clipboard blocked (e.g. an insecure page): the link is on screen to copy by hand.
    }
  };
  const share = async (url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: identity.name, url });
      } catch {
        // The share sheet was dismissed.
      }
    } else copy(url, "main");
  };

  const save = () => {
    const result = changeShopHandle(typed);
    if (!result.ok) {
      setMessage(handleProblemText[result.error]);
      return;
    }
    setEditing(false);
    setValue("");
    setMessage(handle ? "Saved. Your old link still works and goes to the same shop." : "Saved. This is your shop link.");
  };

  const mainLink = handle ? shopLink(origin, handle) : "";

  return (
    <div className="pb-8">
      {header}
      <div className="px-3 md:px-5 space-y-2.5">
        {!publicPageExists && (
          <div className="border border-gl-amber rounded-lg p-3">
            <p className="text-xs text-gl-text">Your public shop page isn&apos;t available to other phones yet, so your link will start working for buyers once GRAPPlive&apos;s server is connected. You can choose it now.</p>
          </div>
        )}

        <section className="border border-gl-border rounded-lg p-3" aria-label="Your shop link">
          <h2 className="text-xs font-semibold text-gl-text mb-1">Your shop link</h2>
          {!showForm && (
            <>
              <p className="text-xs text-gl-text break-all mb-2" data-testid="shop-link">
                {mainLink}
              </p>
              <div className="flex gap-2">
                <button onClick={() => copy(mainLink, "main")} className="flex-1 border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text flex items-center justify-center gap-1.5 active:bg-gl-bg-muted">
                  {copied === "main" ? <IconCheck size={13} aria-hidden="true" /> : <IconCopy size={13} aria-hidden="true" />}
                  {copied === "main" ? "Copied" : "Copy link"}
                </button>
                <button onClick={() => share(mainLink)} className="flex-1 bg-gl-brand text-white rounded-lg py-2 text-xs font-semibold flex items-center justify-center gap-1.5 active:opacity-80">
                  <IconShare size={13} aria-hidden="true" />
                  Share
                </button>
              </div>
              <button
                onClick={() => {
                  setEditing(true);
                  setValue(handle ?? "");
                  setMessage("");
                }}
                className="text-xs font-semibold text-gl-brand py-1.5 mt-1 active:opacity-60"
              >
                Change my link
              </button>
            </>
          )}
          {showForm && (
            <div>
              <p className="text-xs text-gl-text-secondary mb-2">
                {handle ? "Pick a new ending. The old link keeps working, so links you already shared don't break." : "Choose the ending of your shop link. Letters, numbers and hyphens only."}
              </p>
              <label htmlFor="handle" className="block text-xs font-semibold text-gl-text mb-1">
                Link ending
              </label>
              <div className="flex items-center border border-gl-border-strong rounded-lg px-3 focus-within:border-gl-brand">
                <span className="text-xs text-gl-text-secondary shrink-0">{host || "grapplive"}/s/</span>
                <input
                  id="handle"
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value);
                    setMessage("");
                  }}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  className="w-full py-2 pl-1 outline-none text-gl-text bg-transparent"
                />
              </div>
              <p className={`text-xs mt-1 ${problem || taken || message ? "text-gl-red" : "text-gl-text-secondary"}`} role="status">
                {problem ? handleProblemText[problem] : taken ? handleProblemText.taken : message || (typed ? "Looks good." : "")}
              </p>
              {!handle && !value && (
                <button onClick={() => setValue(suggestion)} className="text-xs font-semibold text-gl-brand py-1.5 active:opacity-60">
                  Use {suggestion}
                </button>
              )}
              <div className="flex gap-2 mt-1.5">
                <button
                  onClick={save}
                  disabled={!typed || !!problem || taken}
                  className="flex-1 bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold disabled:opacity-40 active:opacity-80"
                >
                  Save link
                </button>
                {handle && (
                  <button
                    onClick={() => {
                      setEditing(false);
                      setMessage("");
                    }}
                    className="flex-1 border border-gl-border-strong rounded-lg py-2.5 text-xs font-semibold text-gl-text active:bg-gl-bg-muted"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
          {!showForm && message && (
            <p className="text-xs text-gl-green mt-1" role="status">
              {message}
            </p>
          )}
        </section>

        {handle && !showForm && <ShopQrCard url={shopLink(origin, handle)} name={identity.name} />}

        {handle && (
          <section className="border border-gl-border rounded-lg p-3" aria-label="Customer referrals">
            <h2 className="text-xs font-semibold text-gl-text mb-1">Let customers bring friends</h2>
            <p className="text-xs text-gl-text-secondary mb-2">Send this to a happy customer to pass on.</p>
            <button
              onClick={() => window.open(whatsappLink(undefined, `I buy from ${identity.name} on GRAPPlive. Have a look: ${shopLink(origin, handle, "whatsapp")}`), "_blank", "noopener")}
              className="w-full bg-gl-brand text-white rounded-lg py-2.5 text-xs font-semibold"
            >
              Send on WhatsApp
            </button>
          </section>
        )}

        {handle && (
          <section className="border border-gl-border rounded-lg p-3" aria-label="Links for each platform">
            <h2 className="text-xs font-semibold text-gl-text mb-1">A link for each platform</h2>
            <p className="text-xs text-gl-text-secondary mb-2">Put the matching link in your bio or status. It opens the same shop, and tells you which platform the buyer came from.</p>
            <ul className="space-y-1.5">
              {PLATFORM_TAGS.map((tag) => {
                const link = shopLink(origin, handle, tag);
                return (
                  <li key={tag} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gl-text">{referralLabels[tag]}</div>
                      <div className="text-xs text-gl-text-secondary truncate">{link}</div>
                    </div>
                    <button onClick={() => copy(link, tag)} aria-label={`Copy the ${referralLabels[tag]} link`} className="shrink-0 border border-gl-border-strong rounded-lg px-3 py-2 text-xs font-semibold text-gl-text active:bg-gl-bg-muted">
                      {copied === tag ? "Copied" : "Copy"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="border border-gl-border rounded-lg p-3" aria-label="Orders by source">
          <h2 className="text-xs font-semibold text-gl-text mb-1">Where your orders come from</h2>
          {bySource.length === 0 ? (
            <p className="text-xs text-gl-text-secondary">No orders yet. Once buyers order after opening one of your links, they show here by platform.</p>
          ) : (
            <ul>
              {bySource.map((row) => (
                <li key={row.source} className="flex justify-between gap-3 py-1">
                  <span className="text-xs text-gl-text">{row.source === "direct" ? "Direct (no tag)" : referralLabels[row.source]}</span>
                  <span className="text-xs text-gl-text-secondary shrink-0">
                    {row.orders} {row.orders === 1 ? "order" : "orders"} · {ghs(row.valueGHS)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-gl-text-muted mt-1.5">Counts orders not cancelled. A buyer counts under a platform if they opened your tagged link in the 7 days before ordering.</p>
        </section>
      </div>
    </div>
  );
}
