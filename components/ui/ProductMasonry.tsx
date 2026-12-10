import type { ReactNode } from "react";
import { splitIntoColumns } from "@/lib/ui/cardLayout";

// Two staggered columns of cards, as on the Taobao feed. The order reads left, right, left...
// (each card goes to the shorter column), and loading more never reshuffles what is already
// there. `renderItem` draws one card; `className` is for the spacing around the feed.
export function ProductMasonry<T extends { id: string }>({
  items,
  renderItem,
  className = "px-3 md:px-5",
}: {
  items: T[];
  renderItem: (item: T) => ReactNode;
  className?: string;
}) {
  const columns = splitIntoColumns(items, 2);
  return (
    <div className={`flex items-start gap-2 md:gap-3 ${className}`}>
      {columns.map((column, i) => (
        <div key={i} className="flex-1 min-w-0 flex flex-col gap-2 md:gap-3">
          {column.map((item) => (
            <div key={item.id}>{renderItem(item)}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
