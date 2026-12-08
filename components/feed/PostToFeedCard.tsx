import Link from "next/link";
import { IconChevronRight, IconSparkles } from "@tabler/icons-react";

// The dashboard's way into posting to Discover (ROADMAP.md §16 phase 7h).
export function PostToFeedCard() {
  return (
    <Link
      href="/storefront/post"
      className="mx-3 md:mx-5 mb-2.5 border border-gl-border rounded-lg px-3 py-2.5 flex items-center gap-2.5 transition-colors active:bg-gl-bg-muted"
    >
      <div className="w-[34px] h-[34px] rounded-lg bg-gl-brand-soft-bg flex items-center justify-center shrink-0">
        <IconSparkles size={16} className="text-gl-brand-soft-text" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-gl-text">Post to Discover</div>
        <div className="text-xs text-gl-text-secondary">A 24-hour drop, or a link to your TikTok or Instagram post</div>
      </div>
      <IconChevronRight size={16} className="text-gl-text-muted shrink-0" aria-hidden="true" />
    </Link>
  );
}
