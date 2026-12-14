"use client";

import { useRef, useState } from "react";
import { IconArrowRight } from "@tabler/icons-react";
import { isSlideDone } from "@/lib/delivery/riderJob";

// "Slide to Complete" (ROADMAP.md §16 phase 7-B5). A thumb the rider drags along a track; letting
// go past 90% confirms, letting go earlier springs it back. A slide is easy to do by accident
// with a thumb in a pocket, so it only works when `disabled` is false (the code has been
// entered), and the thumb is also a button: Enter or Space confirms for anyone who cannot drag.
const THUMB = 44;

export function SlideToConfirm({
  label,
  disabled,
  onConfirm,
}: {
  label: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startX = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const max = () => Math.max(0, (trackRef.current?.clientWidth ?? 0) - THUMB - 8);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    startX.current = e.clientX - offset;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (startX.current === null) return;
    setOffset(Math.min(max(), Math.max(0, e.clientX - startX.current)));
  };
  const onPointerUp = () => {
    if (startX.current === null) return;
    startX.current = null;
    setDragging(false);
    if (isSlideDone(offset, max())) {
      setOffset(max());
      onConfirm();
      // If the confirmation is refused (a wrong code), the thumb returns to the start.
      setTimeout(() => setOffset(0), 700);
    } else {
      setOffset(0);
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative h-[52px] rounded-2xl bg-gl-brand text-white overflow-hidden select-none ${disabled ? "opacity-40" : ""}`}
    >
      <span className="absolute inset-0 flex items-center justify-center pl-10 text-[13px] font-semibold pointer-events-none">
        {label}
      </span>
      <button
        type="button"
        disabled={disabled}
        aria-label={`${label}. Drag to the right, or press Enter`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          startX.current = null;
          setDragging(false);
          setOffset(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!disabled) onConfirm();
          }
        }}
        style={{
          transform: `translateX(${offset}px)`,
          width: THUMB,
          height: THUMB,
          touchAction: "none",
          transition: dragging ? "none" : "transform 150ms ease-out",
        }}
        className="absolute left-1 top-1 rounded-xl bg-white text-gl-brand flex items-center justify-center"
      >
        <IconArrowRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
