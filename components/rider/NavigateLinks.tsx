"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { IconNavigation } from "@tabler/icons-react";
import { isAppleDevice, mapAppLabels, mapAppsFor, mapLinkFor, type MapTarget } from "@/lib/maps/links";

const subscribe = () => () => {};
const getApple = () => isAppleDevice({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints });

// "Navigate with" buttons for one place: Google Maps and Waze everywhere, Apple Maps
// on Apple devices. `place` names the place for screen readers ("the seller").
export function NavigateLinks({ target, place }: { target: MapTarget; place: string }) {
  const apple = useSyncExternalStore(subscribe, getApple, () => false);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Navigate to ${place}`}>
      <span className="flex items-center gap-1 w-full text-xs text-gl-text-secondary">
        <IconNavigation size={14} aria-hidden="true" /> Navigate with
      </span>
      {mapAppsFor(apple).map((app) => (
        <Link
          key={app}
          href={mapLinkFor[app](target)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center min-h-[40px] px-3 rounded-lg border border-gl-border-strong text-xs font-semibold text-gl-brand active:bg-gl-bg-muted"
        >
          {mapAppLabels[app]}
        </Link>
      ))}
    </div>
  );
}
