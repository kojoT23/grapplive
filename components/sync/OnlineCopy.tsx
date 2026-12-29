"use client";

import { useEffect, useState } from "react";
import { salesErrorText } from "@/components/sales/errors";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { useSaleSyncStore } from "@/lib/sync/saleSync";
import { fetchCopy, sendCopy } from "@/lib/sync/copySync";
import { parseBackup } from "@/lib/sales/backup";
import { formatWhen } from "@/lib/utils/formatWhen";

const button = "w-full border border-gl-border-strong rounded-lg py-2.5 font-semibold mt-2";

// Shown once signed in: the daily copy, or the choice to make when the server already has one.
export function OnlineCopy({ shop }: { shop: string }) {
  const { linked, copiedAt } = useSaleSyncStore();
  const restoreBackup = useSalesBookStore((s) => s.restoreBackup);
  const [found, setFound] = useState<string>();
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (linked) return;
    fetchCopy().then((text) => {
      if (text === null) useSaleSyncStore.setState({ linked: true });
      else if (text) setFound(text);
      else setMessage("Could not check for an online copy. Open this screen again with signal.");
    });
  }, [linked]);

  const restore = () => {
    const r = restoreBackup(found!);
    if (r.ok) useSaleSyncStore.setState({ linked: true });
    setMessage(r.ok ? "Restored. Add your attendants again and set your PIN." : salesErrorText[r.error]);
  };
  const copy = found ? parseBackup(found) : null;

  return (
    <div className="mt-2">
      {linked ? (
        <>
          <p>{copiedAt ? `Full copy saved online: ${formatWhen(copiedAt)}` : "No full copy online yet."}</p>
          <button className={button} onClick={async () => setMessage((await sendCopy(shop, true)) ? "Copy saved." : "Not saved. Check signal, or make a sale first.")}>
            Save a full copy now
          </button>
        </>
      ) : (
        copy && (
          <>
            <p>There is an online copy from {formatWhen(copy.savedAt)} with {copy.lists.entries.length} sales.</p>
            <button className={button} onClick={restore}>Restore it onto this phone</button>
            <button className={button} onClick={() => useSaleSyncStore.setState({ linked: true })}>Keep this phone&apos;s records instead</button>
          </>
        )
      )}
      {message && <p role="status" className="font-semibold mt-1">{message}</p>}
    </div>
  );
}
