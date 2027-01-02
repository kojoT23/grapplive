"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAppStore } from "@/lib/store/useAppStore";
import { useBuyerSession } from "@/lib/sync/buyerSession";
import { useOrderAlerts, type Side } from "@/lib/sync/orderAlerts";

// Checks both sides every 30 seconds while the app is open. Nothing reaches a closed app yet.
export function OrderAlerts() {
  const token = useBuyerSession((s) => s.token);
  const phone = useAppStore((s) => s.phone);
  const alerts = useOrderAlerts((s) => s.alerts);
  const dismiss = useOrderAlerts((s) => s.dismiss);

  useEffect(() => {
    if (!token || !phone) return;
    const check = () => {
      (["buyer", "seller"] as Side[]).forEach((side) =>
        fetch(`/api/orders?as=${side}`, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((b) => b && useOrderAlerts.getState().take(phone, side, b.orders))
          .catch(() => {}),
      );
    };
    check();
    const timer = window.setInterval(check, 30_000);
    return () => window.clearInterval(timer);
  }, [token, phone]);

  if (!token || !alerts.length) return null;
  return (
    <div role="status" className="fixed inset-x-2 z-50 mx-auto max-w-md rounded-lg border border-gl-border-strong bg-white p-3 text-xs text-gl-text shadow-lg" style={{ top: "calc(env(safe-area-inset-top, 0px) + 8px)" }}>
      {alerts.map((a) => (
        <Link key={a.key} href={a.side === "seller" ? "/orders" : "/account/orders"} onClick={dismiss} className="block py-1.5 font-semibold">
          {a.text}
        </Link>
      ))}
      <button onClick={dismiss} className="mt-1 w-full border border-gl-border-strong rounded-lg py-2">Close</button>
    </div>
  );
}
