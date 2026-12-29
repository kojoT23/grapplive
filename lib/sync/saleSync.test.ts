import { afterEach, describe, expect, it, vi } from "vitest";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import type { SaleEntry } from "@/lib/sales/types";
import { syncSales, useSaleSyncStore } from "./saleSync";

const sale = (id: string, extra: Partial<SaleEntry> = {}) =>
  ({ id, sellerId: "a", kind: "sale", lines: [], payment: "cash", totalGHS: 1, soldAt: 1, ...extra }) as SaleEntry;

describe("sale upload", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends only this shop's new sales, once", async () => {
    const send = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", send);
    useSalesBookStore.setState({ entries: [sale("one"), sale("other", { sellerId: "b" }), sale("replaced", { replacesEntryId: "x" })] });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [] });
    await syncSales();
    await syncSales();
    expect(send).toHaveBeenCalledTimes(1);
    expect(useSaleSyncStore.getState().done).toEqual(["one"]);
  });

  it("keeps the sale for later when there is no signal", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    useSalesBookStore.setState({ entries: [sale("one")] });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [] });
    await syncSales();
    expect(useSaleSyncStore.getState().done).toEqual([]);
  });
});
