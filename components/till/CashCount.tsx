"use client";

import { useState } from "react";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { openDayOf } from "@/lib/sales/rules";
import { countedProblem } from "@/lib/sales/rules";
import { useTillShop } from "./shared";

// A walk-in shop counts the till before the phone changes hands, so a shortage has a turn to
// belong to (7-B31). The expected figure is not shown: the count has to be a real one.
export function useCashCount() {
  const { walkIn } = useTillShop();
  const { sellerId, actor } = useShopOperator();
  const open = useSalesBookStore((s) => !!openDayOf(s.days, sellerId));
  const [text, setText] = useState("");
  const needed = walkIn && open;
  const counted = text.trim() === "" ? NaN : Number(text);

  return {
    ready: !needed || !countedProblem(counted),
    field: needed ? (
      <input value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" placeholder="First count the cash in the till (GHS)" aria-label="Cash counted" className="w-full border border-gl-border-strong rounded-lg px-3 py-2.5 my-2 text-[13px] text-gl-text outline-none" />
    ) : null,
    // Call after the switch succeeds; `actor` is still the person who handed over.
    save: (toName: string) => {
      if (needed) useSalesBookStore.getState().recordHandover({ countedGHS: counted, from: actor, toName });
      setText("");
    },
  };
}
