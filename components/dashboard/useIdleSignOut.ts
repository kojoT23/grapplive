"use client";

import { useEffect, useRef, useState } from "react";
import { IDLE_LIMIT_MS, idleRemainingMs } from "@/lib/dashboard/idle";

// Counts down while nobody touches the screen and calls onExpire at zero. Any tap, key press or
// scroll starts the count again. Returns the milliseconds left, for the header.
export function useIdleSignOut(onExpire: () => void, limitMs: number = IDLE_LIMIT_MS): number {
  const [remainingMs, setRemainingMs] = useState(limitMs);
  const lastActive = useRef(0);
  const expire = useRef(onExpire);

  useEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    lastActive.current = Date.now();
    const touch = () => {
      lastActive.current = Date.now();
    };
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    for (const e of events) window.addEventListener(e, touch, { capture: true, passive: true });
    const timer = setInterval(() => {
      const left = idleRemainingMs(lastActive.current, Date.now(), limitMs);
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(timer);
        expire.current();
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, touch, { capture: true });
    };
  }, [limitMs]);

  return remainingMs;
}
