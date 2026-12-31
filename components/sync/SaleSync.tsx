"use client";

import { useEffect } from "react";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useAppStore } from "@/lib/store/useAppStore";
import { useSellerIdentityStore } from "@/lib/store/useSellerIdentityStore";
import { dropSignIn } from "@/lib/sync/authClient";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { sendCopy } from "@/lib/sync/copySync";
import { syncSales, useSaleSyncStore } from "@/lib/sync/saleSync";

// Shows nothing. Uploads after a sale, when the signal returns, and every minute.
export function SaleSync() {
  const entries = useSalesBookStore((s) => s.entries);
  const customers = useSalesBookStore((s) => s.customers);
  const cashNotes = useSalesBookStore((s) => s.cashNotes);
  const shop = useCurrentSellerName();
  const linked = useSaleSyncStore((s) => s.linked);
  const products = useCatalogStore((s) => s.products);
  const token = useSaleSyncStore((s) => s.token);
  const ready = useAppStore((s) => s.hasHydrated);
  const appPhone = useAppStore((s) => s.phone);
  const account = useSellerIdentityStore((s) => s.identitiesByPhone[appPhone]?.id);
  const signedPhone = useSaleSyncStore((s) => s.phone);
  const bookId = useSaleSyncStore((s) => s.bookId);

  // The sign-in belongs to the phone number the app is signed in with.
  useEffect(() => {
    if (!ready || !token) return;
    if (appPhone !== signedPhone) dropSignIn();
    else if (account && bookId !== account) useSaleSyncStore.setState({ bookId: account });
  }, [ready, token, appPhone, signedPhone, account, bookId]);

  useEffect(() => {
    if (!token) return;
    const run = () => {
      syncSales();
      sendCopy(shop ?? "");
    };
    run();
    window.addEventListener("online", run);
    const timer = window.setInterval(run, 60_000);
    return () => {
      window.removeEventListener("online", run);
      window.clearInterval(timer);
    };
  }, [entries, customers, cashNotes, token, linked, shop, products, bookId]);
  return null;
}
