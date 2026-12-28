"use client";

import { useRouter } from "next/navigation";
import { IconScan, IconPackage, IconMessage2 } from "@tabler/icons-react";

export function QuickActionsSheet({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  // The closed sheet is hidden with `visibility`, not only by sliding it off the
  // screen. Sliding relies on the CSS `translate` property, which older Android
  // browsers don't understand: there the sheet never slid away and sat on top of the
  // bottom bar, looking stuck open. `visibility` works everywhere; it also takes the
  // closed sheet's buttons out of the tab order and away from screen readers. The
  // transition keeps it visible until the slide-out has finished.
  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={`fixed inset-0 z-40 flex items-end justify-center transition-[background-color,visibility] duration-300 ${
        isOpen ? "bg-black/45 pointer-events-auto visible" : "bg-transparent pointer-events-none invisible"
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[480px] md:max-w-[720px] bg-white rounded-t-2xl px-4 pt-3 pb-6 transition-transform duration-300 ${
          isOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="w-9 h-1 bg-gl-border-strong rounded-full mx-auto mb-4" />

        <div className="grid grid-cols-3 gap-2.5">
          <button
            onClick={() => go("/grappstore/scan")}
            className="flex flex-col items-center gap-1.5 py-3.5 px-1.5 rounded-2xl bg-gl-bg-muted active:bg-gl-border transition-colors"
          >
            <IconScan size={20} className="text-gl-text-secondary" />
            <span className="text-xs text-gl-text text-center">Scan &amp; shop</span>
          </button>
          <button
            onClick={() => go("/grappstore/orders")}
            className="flex flex-col items-center gap-1.5 py-3.5 px-1.5 rounded-2xl bg-gl-bg-muted active:bg-gl-border transition-colors"
          >
            <IconPackage size={20} className="text-gl-text-secondary" />
            <span className="text-xs text-gl-text text-center">Track order</span>
          </button>
          <button
            onClick={() => go("/grappstore/request-item")}
            className="flex flex-col items-center gap-1.5 py-3.5 px-1.5 rounded-2xl bg-gl-bg-muted active:bg-gl-border transition-colors"
          >
            <IconMessage2 size={20} className="text-gl-text-secondary" />
            <span className="text-xs text-gl-text text-center">Request item</span>
          </button>
        </div>
      </div>
    </div>
  );
}
