"use client";

import { useState } from "react";
import { IconCheck, IconChevronDown } from "@tabler/icons-react";

// A small round Ghana flag (red, gold and green bands with a black star), drawn here so
// there is no image file and no emoji that some phones draw as letters.
function GhanaFlag({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="shrink-0 rounded-full">
      <clipPath id="gh-flag">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#gh-flag)">
        <rect width="24" height="8" y="0" fill="#CE1126" />
        <rect width="24" height="8" y="8" fill="#FCD116" />
        <rect width="24" height="8" y="16" fill="#006B3F" />
        <path d="m12 8.4 1.1 3.3h3.5l-2.8 2 1.1 3.3-2.9-2-2.9 2 1.1-3.3-2.8-2h3.5z" fill="#000" />
      </g>
    </svg>
  );
}

// "EN" chip at the top left of the sign-in screen (ROADMAP.md §16 phase 7g). English is the
// only language today, so the list shows only that, and says more are coming.
export function LanguageChip() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Language: English"
        className="flex h-11 items-center gap-2 rounded-xl border border-gl-border bg-white px-3 text-sm font-semibold text-gl-text active:bg-gl-bg-muted"
      >
        <GhanaFlag />
        EN
        <IconChevronDown size={16} className={`text-gl-text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open ? (
        <div className="absolute left-0 top-12 z-20 w-52 rounded-xl border border-gl-border bg-white p-1 shadow-lg">
          <button
            type="button"
            role="option"
            aria-selected="true"
            onClick={() => setOpen(false)}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-gl-text active:bg-gl-bg-muted"
          >
            English
            <IconCheck size={18} className="text-gl-brand" aria-hidden="true" />
          </button>
          <p className="px-3 pb-2 pt-1 text-xs text-gl-text-muted">More languages coming soon</p>
        </div>
      ) : null}
    </div>
  );
}
