"use client";

import { IconCircleCheckFilled } from "@tabler/icons-react";
import { SELLER_TYPES, type SellerType } from "@/lib/seller/onboarding";

const brand = "var(--color-gl-brand)";
const soft = "var(--color-gl-brand-soft-bg)";
const green = "#0B6E4F";
const skin = "#8D5A3B";

// Small original drawings, so a seller can recognise themselves before reading (phase 7-B23).
const art: Record<SellerType, React.ReactNode> = {
  walk_in_shop: (
    <><path d="M20 26h200M20 56h200" />{[32,56,80,104,128,152,176,200].map((x,i)=><rect key={x} x={x-8} y={i%2?10:6} width="16" height={i%2?16:20} rx="3" fill={i%3?brand:green} stroke="none" />)}{[40,76,164,196].map((x)=><rect key={x} x={x-12} y="40" width="24" height="16" rx="4" fill={soft} />)}<circle cx="120" cy="52" r="12" fill={skin} /><path d="M100 88c2-28 38-28 40 0z" fill={brand} /><rect x="30" y="88" width="180" height="22" rx="4" fill={soft} /></>
  ),
  shop: (
    <><circle cx="62" cy="34" r="13" fill={skin} /><path d="M40 108c0-62 44-62 44 0z" fill={brand} /><rect x="86" y="44" width="24" height="40" rx="5" fill="#fff" /><path d="M126 96h34M132 96l6-34h20l6 34z" fill={soft} /><rect x="168" y="58" width="32" height="28" rx="4" fill={green} /><circle cx="176" cy="100" r="11" /><circle cx="214" cy="100" r="11" /><path d="M176 100l14-16h18l6 16" /></>
  ),
  individual: (
    <><circle cx="120" cy="30" r="13" fill={skin} /><path d="M96 78c0-44 48-44 48 0z" fill={brand} /><rect x="50" y="78" width="140" height="10" rx="3" fill={soft} /><path d="M62 88v24M178 88v24" />{[70,100,140,170].map((x,i)=><rect key={x} x={x-10} y={i%2?64:58} width="20" height={i%2?14:20} rx="6" fill={i%2?green:brand} />)}</>
  ),
  reseller_creator: (
    <><circle cx="62" cy="34" r="13" fill={skin} /><path d="M38 108c0-62 48-62 48 0z" fill={brand} /><circle cx="178" cy="34" r="13" fill={skin} /><path d="M154 108c0-62 48-62 48 0z" fill={green} /><rect x="104" y="42" width="32" height="54" rx="6" fill="#fff" /><rect x="111" y="54" width="18" height="18" rx="3" fill={soft} /><path d="M112 82h16M86 70h18M136 70h18" /></>
  ),
};

export function SellerTypeCards({ value, onChange }: { value: SellerType | null; onChange: (type: SellerType) => void }) {
  return (
    <div role="radiogroup" aria-label="How do you sell?" className="flex flex-col gap-2.5">
      {SELLER_TYPES.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={value === t.value}
          onClick={() => onChange(t.value)}
          className={`text-left border rounded-xl overflow-hidden active:scale-[0.99] transition-transform ${
            value === t.value ? "border-[1.5px] border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border-strong"
          }`}
        >
          <svg viewBox="0 0 240 116" aria-hidden="true" className="w-full h-28 bg-gl-bg-muted" fill="none" stroke="#3a2a22" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {art[t.value]}
          </svg>
          <span className="flex items-start gap-2 px-3 py-2">
            <span className="flex-1">
              <span className="block text-[13px] font-semibold text-gl-text">{t.label}</span>
              <span className="block text-xs text-gl-text-secondary">{t.hint}</span>
            </span>
            {value === t.value && <IconCircleCheckFilled size={20} className="text-gl-brand shrink-0" aria-hidden="true" />}
          </span>
        </button>
      ))}
    </div>
  );
}
