import { BrandMark } from "@/components/ui/BrandMark";

// The logo block at the top of the sign-in screens (ROADMAP.md §16 phase 7f): mark, then
// the name with "live" in the brand colour, then the tagline.
export function AuthHeader({ compact = false }: { compact?: boolean }) {
  return (
    <header className="flex flex-col items-center text-center">
      <BrandMark size={compact ? 52 : 68} />
      <div className={`${compact ? "mt-2.5 text-[22px]" : "mt-3.5 text-[28px]"} font-extrabold tracking-tight leading-none text-gl-text`}>
        GRAPP<span className="text-gl-brand">live</span>
      </div>
      <p className="mt-1.5 text-sm text-gl-text-secondary">Buy it. Try it. Zoom it. Live.</p>
    </header>
  );
}
