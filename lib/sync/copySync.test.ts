import { afterEach, describe, expect, it, vi } from "vitest";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { sendCopy } from "./copySync";
import { useSaleSyncStore } from "./saleSync";

describe("online copy", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("waits until linked, never sends an empty book, and sends once a day", async () => {
    const send = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", send);
    useSaleSyncStore.setState({ token: "t", bookId: "a", linked: false, copiedAt: undefined });
    useSalesBookStore.setState({ customers: [{ id: "c", sellerId: "a", name: "Ama", createdAt: 1, createdBy: { role: "owner", id: "o", name: "O" } }] });
    expect(await sendCopy("Shop")).toBe(false);
    useSaleSyncStore.setState({ linked: true, bookId: "empty" });
    expect(await sendCopy("Shop")).toBe(false);
    useSaleSyncStore.setState({ bookId: "a" });
    expect(await sendCopy("Shop")).toBe(true);
    expect(await sendCopy("Shop")).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
