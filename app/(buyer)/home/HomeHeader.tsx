import Link from "next/link";
import { IconSearch } from "@tabler/icons-react";
import { categories } from "@/lib/mock-data/home";
import { HomeLocationButton } from "./HomeLocationButton";
import { HomeNotificationBell } from "./HomeNotificationBell";

// The Home header: orange, stuck to the top of the screen while the page scrolls underneath
// it (the layout big shopping apps use). Row one is the delivery location and the category
// tabs; row two is the search bar. "For you" is this page; the others open that category.
export function HomeHeader() {
  return (
    <header className="sticky top-0 z-30 bg-gl-brand">
      <div className="flex items-center gap-1 pl-3 pr-1 md:pl-5">
        <HomeLocationButton onBrand />
        <nav aria-label="Categories" className="flex-1 min-w-0 flex items-center gap-4 overflow-x-auto pl-1 pr-3">
          <span
            aria-current="page"
            className="shrink-0 py-2 text-[15px] font-bold text-white border-b-[3px] border-white"
          >
            For you
          </span>
          {categories.map((cat) => (
            <Link
              key={cat}
              href={`/category/${cat.toLowerCase()}`}
              className="shrink-0 py-2 text-[15px] font-medium text-white border-b-[3px] border-transparent active:opacity-60 transition-opacity focus-visible:outline-white"
            >
              {cat}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 px-3 md:px-5 pt-1 pb-2.5">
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
        <HomeNotificationBell />
      </div>
    </header>
  );
}
