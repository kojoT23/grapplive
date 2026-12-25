"use client";

import { useEffect, useState } from "react";

let asked = false; // once per app load is enough, and saves the shop's data

// Keeps the till's screens on the phone and says, truthfully, whether they are
// there (ROADMAP.md §16 phase 7-B32a). Only the built app does this, not `npm run dev`.
export function OfflineTill({ show = false }: { show?: boolean }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState("");

  useEffect(() => {
    // Say why, rather than staying silent: otherwise offline just "doesn't work".
    const why =
      process.env.NODE_ENV !== "production"
        ? "Offline is off in npm run dev"
        : !window.isSecureContext
          ? "Offline needs an https link"
          : !("serviceWorker" in navigator)
            ? "This browser can't work offline"
            : "";
    if (why) {
      const t = setTimeout(() => setBlocked(why), 0);
      return () => clearTimeout(t);
    }
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "till-ready") setReady((r) => r || !!e.data.ready);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    // Already kept from an earlier visit?
    caches
      .match("/sales/sell")
      .then((found) => setReady((r) => r || !!found))
      .catch(() => {});
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        if (asked || !navigator.onLine) return;
        asked = true;
        registration.active?.postMessage("refresh");
        // Ask the browser not to clear the shop's records when the phone is low on space.
        navigator.storage?.persist?.().catch(() => {});
      })
      .catch(() => setBlocked("Offline could not start in this browser"));
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  if (show && blocked) return <p className="text-xs font-semibold text-gl-amber-soft-text text-center py-2">{blocked}</p>;
  if (!show || ready === null) return null;
  return (
    <p className="text-xs text-gl-text-secondary text-center py-2">
      {ready ? "Ready to sell with data off" : "Keep data on to get the till ready for offline"}
    </p>
  );
}
