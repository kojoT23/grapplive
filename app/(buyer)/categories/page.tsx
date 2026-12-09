import Link from "next/link";
import { IconSearch } from "@tabler/icons-react";
import { TabBar } from "@/components/ui/TabBar";
import { CategoryBrowser } from "@/components/categories/CategoryBrowser";
import { buyerTabs } from "@/lib/nav/buyer-tabs";

// Categories (ROADMAP.md §16 phase 7k). A fixed-height page: the search header stays put and
// the two panes in CategoryBrowser scroll on their own, so the page itself does not scroll.
// The header is 60px (same search pill as Home, phase 7j) and the tab bar 63px.
export default function CategoriesPage() {
  return (
    <div>
      <header className="sticky top-0 z-30 h-[60px] bg-gl-brand flex items-center px-3 md:px-5">
        <Link
          href="/search"
          aria-label="Search GRAPPlive"
          className="flex-1 min-w-0 h-10 bg-white rounded-full pl-4 pr-1 flex items-center justify-between gap-2 text-[13px] text-gl-text-secondary focus-visible:outline-white"
        >
          <span className="truncate">Search GRAPPlive</span>
          <span className="w-14 h-8 rounded-full bg-gl-brand flex items-center justify-center shrink-0" aria-hidden="true">
            <IconSearch size={18} className="text-white" />
          </span>
        </Link>
      </header>

      <CategoryBrowser />

      <TabBar tabs={buyerTabs} activeHref="/categories" />
    </div>
  );
}
