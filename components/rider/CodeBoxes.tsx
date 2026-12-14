"use client";

import { IconCheck } from "@tabler/icons-react";

// Four boxes for the buyer's 4-digit delivery code, after the mockup. It is one real text input
// (so the number keyboard, paste and screen readers work) laid over four boxes that show the
// digits as they are typed. The rider types what the buyer tells them; nothing is shown that
// the rider did not enter.
export function CodeBoxes({
  value,
  onChange,
  disabled,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="relative flex items-center gap-2">
      <div className="relative flex gap-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-11 w-10 rounded-lg border bg-white flex items-center justify-center text-[18px] font-semibold text-gl-text ${
              value.length === i && !disabled ? "border-gl-brand" : "border-gl-border-strong"
            }`}
          >
            {value[i] ?? ""}
          </div>
        ))}
      </div>
      <IconCheck size={20} className={value.length === 4 ? "text-gl-green" : "text-transparent"} aria-hidden="true" />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className="absolute left-0 top-0 h-11 w-[168px] opacity-0 disabled:cursor-not-allowed"
      />
    </div>
  );
}
