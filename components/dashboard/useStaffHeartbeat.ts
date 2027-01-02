"use client";

import { useEffect } from "react";

const EVERY_MS = 60_000;

// Tells the server that somebody is really using the screen, at most once a minute, so its 15-minute
// idle rule matches what the person sees. If the server has already ended the session, sign out here too.
export function useStaffHeartbeat(onEnded: () => void) {
  useEffect(() => {
    let last = 0;
    const beat = async () => {
      if (Date.now() - last < EVERY_MS) return;
      last = Date.now();
      try {
        const res = await fetch("/staff/v1/session");
        // 404 means no database on this server: the passphrase prototype, nothing to end.
        if (res.ok && (await res.json()).staff === null) onEnded();
      } catch {
        // Offline: the countdown on this screen still applies.
      }
    };
    beat();
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    for (const e of events) window.addEventListener(e, beat, { capture: true, passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, beat, { capture: true });
    };
  }, [onEnded]);
}
