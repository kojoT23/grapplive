"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { SLIDE_MS, nextSlide } from "@/lib/ui/photoMotion";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(query);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const getReduced = () => window.matchMedia(query).matches;

// A few photos that fade into each other, slowly. With one photo it is just the photo; with
// none, `fallback`. It fills its nearest positioned parent unless `className` says otherwise.
// With none, Someone who asked their phone for less motion sees the first photo only.
// The photos are data URLs a seller uploaded, so plain <img> (as the feed cards use).
export function PhotoMotion({
  slides,
  alt,
  fallback,
  className = "absolute inset-0",
}: {
  slides: string[];
  alt: string;
  fallback: ReactNode;
  className?: string;
}) {
  const reduced = useSyncExternalStore(subscribe, getReduced, () => true);
  const [index, setIndex] = useState(0);
  const count = slides.length;

  useEffect(() => {
    if (count < 2 || reduced) return;
    const id = setInterval(() => setIndex((i) => nextSlide(i, count)), SLIDE_MS);
    return () => clearInterval(id);
  }, [count, reduced]);

  if (count === 0) return <div className={`overflow-hidden ${className}`}>{fallback}</div>;

  const shown = reduced ? 0 : index % count;
  return (
    <div className={`overflow-hidden bg-gl-page-bg ${className}`}>
      {slides.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src.slice(-40) + i}
          src={src}
          alt={i === 0 ? alt : ""}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-in-out ${
            i === shown ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
    </div>
  );
}
