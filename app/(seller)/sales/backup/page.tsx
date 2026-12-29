"use client";

import Link from "next/link";
import { useState } from "react";
import { CloudBackupCard } from "@/components/sync/CloudBackupCard";
import { salesErrorText } from "@/components/sales/errors";
import { TillTabs, useTillShop } from "@/components/till/shared";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { buildBackup, parseBackup, type Backup } from "@/lib/sales/backup";
import { dateKey } from "@/lib/sales/till";
import { formatWhen } from "@/lib/utils/formatWhen";

export default function BackupPage() {
  const { isChecking } = useRequireAuth("sell");
  const { sellerId } = useShopOperator();
  const { shopName } = useTillShop();
  const last = useSalesBookStore((s) => s.lastBackupBySeller[sellerId]);
  const { hasHydrated, markBackedUp, restoreBackup } = useSalesBookStore();
  const [picked, setPicked] = useState<{ text: string; backup: Backup }>();
  const [message, setMessage] = useState("");
  if (isChecking || !hasHydrated) return null;

  const save = () => {
    const now = Date.now();
    // Plain text, because phones will share a text file but not a .json one.
    const file = new File([buildBackup(useSalesBookStore.getState(), sellerId, shopName, now)], `grapplive-backup-${dateKey(now)}.txt`, { type: "text/plain" });
    // Phones share the file; a computer's share menu may have no way to save it, so it downloads.
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).then(markBackedUp).catch(() => {});
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
    markBackedUp();
  };

  const pick = async (file?: File) => {
    setPicked(undefined);
    if (!file) return;
    const text = await file.text();
    const backup = parseBackup(text);
    if (!backup) return setMessage(salesErrorText.bad_file);
    setMessage("");
    setPicked({ text, backup });
  };

  return (
    <div className="px-3 md:px-5 pt-3.5 pb-20">
      <h1 className="text-[14px] font-semibold text-gl-text mb-1">Backup</h1>
      <p className="text-xs text-gl-text-secondary mb-2">
        Your records are only on this phone. Save a copy and send it to yourself. It holds your customers&apos; names and numbers, so don&apos;t share it with others.
      </p>
      <button onClick={save} className="w-full bg-gl-brand text-white rounded-lg py-3 text-[13px] font-semibold">Save backup</button>
      <p className="text-xs text-gl-text-secondary mt-1 mb-4">{last ? `Last backup: ${formatWhen(last)}` : "No backup yet."}</p>

      <CloudBackupCard />

      <h2 className="text-xs font-semibold text-gl-text mb-1">Restore on a new or cleared phone</h2>
      <input type="file" accept=".txt,.json,text/plain,application/json" aria-label="Backup file" onChange={(e) => pick(e.target.files?.[0])} className="block w-full text-xs text-gl-text py-2" />
      {picked && (
        <div className="border border-gl-border-strong rounded-lg p-3 text-xs text-gl-text">
          <p className="mb-2">
            {picked.backup.shop}, saved {formatWhen(picked.backup.savedAt)}: {picked.backup.lists.entries.length} sales, {picked.backup.lists.customers.length} customers.
          </p>
          <button
            onClick={() => {
              const r = restoreBackup(picked.text);
              setMessage(r.ok ? "Restored. Add your attendants again and set your PIN." : salesErrorText[r.error]);
              setPicked(undefined);
            }}
            className="w-full bg-gl-brand text-white rounded-lg py-2.5 font-semibold"
          >
            Restore these records
          </button>
        </div>
      )}
      {message && <p role="status" className="text-xs font-semibold text-gl-text mt-2">{message}</p>}
      <Link href="/dashboard" className="block text-xs font-semibold text-gl-brand py-3">Back to shop</Link>
      <TillTabs active="/dashboard" />
    </div>
  );
}
