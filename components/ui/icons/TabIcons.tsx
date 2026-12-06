import type { ReactNode } from "react";

// The tab bar icons (ROADMAP.md §16 phase 7e): two-tone, chunky and rounded, so they have a
// little depth without being heavy. Each is one solid shape plus a lighter second layer of
// the SAME colour (opacity), so a single text colour class themes the whole icon: the active
// tab is brand orange, the others muted grey. Plain inline SVG: well under 1 KB each, no
// image files, no package, sharp on any phone. Drawn for GRAPPlive, not copied from anywhere.

export type TabIconProps = { size?: number; className?: string };
export type TabIcon = (props: TabIconProps) => ReactNode;

const SOFT = 0.35;
const STROKE = { stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Svg({ size = 22, className, children }: TabIconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const HomeIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M5 10.8 12 5l7 5.8V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="currentColor" opacity={SOFT} />
    <path d="M3 11.5 12 4l9 7.5" {...STROKE} />
    <rect x="9.5" y="13.5" width="5" height="7.5" rx="1.6" fill="currentColor" />
  </Svg>
);

export const CategoriesIcon: TabIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="3" width="8" height="8" rx="2.6" fill="currentColor" />
    <rect x="13" y="3" width="8" height="8" rx="2.6" fill="currentColor" opacity={SOFT} />
    <rect x="3" y="13" width="8" height="8" rx="2.6" fill="currentColor" opacity={SOFT} />
    <rect x="13" y="13" width="8" height="8" rx="2.6" fill="currentColor" />
  </Svg>
);

export const CartIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M6.2 7.5H20.5l-1.6 6.3a1.8 1.8 0 0 1-1.7 1.4H8.2z" fill="currentColor" opacity={SOFT} />
    <path d="M3 4h2.4l1.9 10.2a1.6 1.6 0 0 0 1.6 1.3H17" {...STROKE} />
    <circle cx="9.5" cy="19.6" r="1.8" fill="currentColor" />
    <circle cx="17" cy="19.6" r="1.8" fill="currentColor" />
  </Svg>
);

export const AccountIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M4 20.2c0-3.9 3.6-6.2 8-6.2s8 2.3 8 6.2c0 .5-.4.8-.8.8H4.8c-.4 0-.8-.3-.8-.8z" fill="currentColor" opacity={SOFT} />
    <circle cx="12" cy="8" r="4.2" fill="currentColor" />
  </Svg>
);

// A three-sided box: the left face is solid, the top and right lighter, which is what
// gives it depth.
export const PackageIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M12 2.5 20.5 7 12 11.5 3.5 7z" fill="currentColor" opacity={0.55} />
    <path d="M3.5 7 12 11.5v10L3.5 17z" fill="currentColor" />
    <path d="M20.5 7 12 11.5v10l8.5-4.5z" fill="currentColor" opacity={SOFT} />
  </Svg>
);

export const BagIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M5.2 8.5h13.6l.9 10.6a2 2 0 0 1-2 1.9H6.3a2 2 0 0 1-2-1.9z" fill="currentColor" opacity={SOFT} />
    <path d="M5.4 13.5h13.2l.3 5.6a2 2 0 0 1-2 1.9H7.1a2 2 0 0 1-2-1.9z" fill="currentColor" />
    <path d="M8.6 10.8V7.4a3.4 3.4 0 0 1 6.8 0v3.4" {...STROKE} />
  </Svg>
);

export const DashboardIcon: TabIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="3" width="8" height="10" rx="2.4" fill="currentColor" />
    <rect x="13" y="3" width="8" height="6" rx="2.4" fill="currentColor" opacity={SOFT} />
    <rect x="13" y="11" width="8" height="10" rx="2.4" fill="currentColor" />
    <rect x="3" y="15" width="8" height="6" rx="2.4" fill="currentColor" opacity={SOFT} />
  </Svg>
);

export const CustomersIcon: TabIcon = (p) => (
  <Svg {...p}>
    <circle cx="16.8" cy="8" r="3" fill="currentColor" opacity={SOFT} />
    <path d="M16 13.8c3.2 0 5.6 1.8 5.6 4.6 0 .5-.4.8-.8.8H15z" fill="currentColor" opacity={SOFT} />
    <circle cx="9.5" cy="8.5" r="3.6" fill="currentColor" />
    <path d="M2.5 19.2c0-3.4 3-5.4 7-5.4s7 2 7 5.4c0 .5-.4.8-.8.8H3.3c-.4 0-.8-.3-.8-.8z" fill="currentColor" />
  </Svg>
);

export const WalletIcon: TabIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="6.5" width="18" height="13.5" rx="3.2" fill="currentColor" opacity={SOFT} />
    <path d="M3 10V8.6a3.2 3.2 0 0 1 3.2-3.2H16" {...STROKE} />
    <rect x="13.5" y="11" width="7.5" height="5.6" rx="2.8" fill="currentColor" />
    <circle cx="16.8" cy="13.8" r="1" fill="#fff" />
  </Svg>
);

export const BroadcastIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2" {...STROKE} opacity={SOFT} />
    <path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4" {...STROKE} />
    <circle cx="12" cy="12" r="2.6" fill="currentColor" />
  </Svg>
);

export const MotorbikeIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M7.5 16.5 9.6 11h5.6l2.6 5.5z" fill="currentColor" opacity={SOFT} />
    <path d="M14 7.5h2.6l1.4 6" {...STROKE} />
    <rect x="8.4" y="9" width="5.4" height="2.4" rx="1.2" fill="currentColor" />
    <circle cx="5.5" cy="16.8" r="3.2" {...STROKE} strokeWidth={2} />
    <circle cx="18.5" cy="16.8" r="3.2" {...STROKE} strokeWidth={2} />
  </Svg>
);

export const RouteIcon: TabIcon = (p) => (
  <Svg {...p}>
    <path d="M8.6 18h6.4a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.4" {...STROKE} opacity={0.55} />
    <circle cx="6" cy="18" r="2.6" fill="currentColor" />
    <circle cx="18" cy="4" r="2.4" fill="currentColor" />
  </Svg>
);

export const HistoryIcon: TabIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" fill="currentColor" opacity={SOFT} />
    <circle cx="12" cy="12" r="9" {...STROKE} strokeWidth={2} />
    <path d="M12 7v5l3.2 2" {...STROKE} />
  </Svg>
);
