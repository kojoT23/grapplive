// The GRAPPlive mark: a rounded orange tile with a "live signal" (a dot with arcs either
// side), the same idea as the Discover tab icon (ROADMAP.md §16 phase 7f). A drawing in the
// app, not an image file. To use the real logo later, replace the contents of this file.
export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gl-mark" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E4562F" />
          <stop offset="1" stopColor="#C23516" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="20" fill="url(#gl-mark)" />
      <path
        d="M13 13a27 27 0 0 0 0 38M51 13a27 27 0 0 1 0 38"
        stroke="#fff"
        strokeOpacity=".45"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M22 22a14 14 0 0 0 0 20M42 22a14 14 0 0 1 0 20"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="5.5" fill="#fff" />
    </svg>
  );
}
