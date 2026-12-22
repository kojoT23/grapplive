import { describe, it, expect, vi, afterEach } from "vitest";
import { safeJSONStorage } from "./safe-storage";
import { hasUnsavedChanges } from "./save-status";

afterEach(() => vi.restoreAllMocks());

describe("save status (7-B22)", () => {
  it("flags a failed write and clears once that store saves again", () => {
    const write = () => safeJSONStorage!.setItem("k", { state: {}, version: 0 });
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("QuotaExceededError");
    });
    write();
    expect(hasUnsavedChanges()).toBe(true);
    write();
    expect(hasUnsavedChanges()).toBe(false);
  });
});
