import Link from "next/link";
import { IconCamera, IconScan, IconSearch } from "@tabler/icons-react";
import { categories } from "@/lib/mock-data/home";
import { HomeLocationButton } from "./HomeLocationButton";
import { HomeNotificationBell } from "./HomeNotificationBell";
import { HomeVoiceSearchButton } from "./HomeVoiceSearchButton";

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
        {/* The search bar after Taobao's: scan, then the words, then camera, microphone and the
            search button. Scan and camera open the GrappStore Scan & shop and Photo search
            pages (both still demos, and GrappStore products only); the microphone is real voice
            search and only shows where the browser has it. */}
        <div className="flex-1 min-w-0 h-10 bg-white rounded-full pl-1 pr-1 flex items-center">
          <Link
            href="/grappstore/scan"
            aria-label="Scan a code"
            className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-gl-text active:bg-gl-bg-muted"
          >
            <IconScan size={20} aria-hidden="true" />
          </Link>
          <span className="w-px h-5 bg-gl-border-strong shrink-0" aria-hidden="true" />
          <Link
            href="/search"
            className="flex-1 min-w-0 h-10 pl-2 flex items-center text-[13px] text-gl-text-secondary"
          >
            <span className="truncate">Search GRAPPlive</span>
          </Link>
          <Link
            href="/grappstore/photo-search"
            aria-label="Search by photo"
            className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-gl-text-secondary active:bg-gl-bg-muted"
          >
            <IconCamera size={20} aria-hidden="true" />
          </Link>
          <HomeVoiceSearchButton />
          <Link
            href="/search"
            aria-label="Search"
            className="w-12 h-8 ml-0.5 rounded-full bg-gl-brand flex items-center justify-center shrink-0"
          >
            <IconSearch size={18} className="text-white" aria-hidden="true" />
          </Link>
        </div>
        <HomeNotificationBell />
      </div>
    </header>
  );
}
