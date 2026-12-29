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
    useSalesBookStore.setState({ customers: [], cashNotes: [], entries: [sale("one"), sale("other", { sellerId: "b" }), sale("fix", { kind: "correction", correctsEntryId: "missing" })] });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [] });
    await syncSales();
    await syncSales();
    expect(send).toHaveBeenCalledTimes(1);
    expect(useSaleSyncStore.getState().done).toEqual(["one"]);
  });

  it("keeps the sale for later when there is no signal", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    useSalesBookStore.setState({ customers: [], cashNotes: [], entries: [sale("one")] });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [] });
    await syncSales();
    expect(useSaleSyncStore.getState().done).toEqual([]);
  });

  it("sends a cancellation after its sale, once", async () => {
    const send = vi.fn(async (_url: string) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", send);
    useSalesBookStore.setState({ customers: [], cashNotes: [], entries: [sale("one", { voided: { at: 2, by: { role: "owner", id: "o", name: "O" }, reason: "wrong" } })] });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [], voidsDone: [] });
    await syncSales();
    await syncSales();
    expect(send.mock.calls.map((c) => c[0])).toEqual(["/api/shop/sales", "/api/shop/sales/void"]);
  });

  it("sends a correction after its sale, then the replacement is a sale too", async () => {
    const send = vi.fn(async (_url: string) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", send);
    useSalesBookStore.setState({ customers: [], cashNotes: [],
      entries: [sale("new", { replacesEntryId: "old" }), sale("fix", { kind: "correction", correctsEntryId: "old", reason: "wrong", enteredAt: 2 }), sale("old")],
    });
    useSaleSyncStore.setState({ token: "t", bookId: "a", done: [], refused: [], voidsDone: [], fixesDone: [] });
    await syncSales();
    await syncSales();
    expect(send.mock.calls.map((c) => c[0])).toEqual(["/api/shop/sales", "/api/shop/sales", "/api/shop/sales/correct"]);
  });
});
