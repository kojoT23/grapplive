import { describe, expect, it } from "vitest";
import { isSlideDone, itemSummary, jobRef, riderStatusChip } from "./riderJob";

describe("riderStatusChip", () => {
  it("names each step the rider can be on", () => {
    expect(riderStatusChip("heading_to_pickup")).toBe("Heading to Seller");
    expect(riderStatusChip("out_for_delivery")).toBe("Heading to Buyer");
    expect(riderStatusChip("at_dropoff")).toBe("At the buyer");
    expect(riderStatusChip("returning")).toBe("Returning parcel");
  });
  it("has a fallback for any other status", () => {
    expect(riderStatusChip("delivered")).toBe("In progress");
  });
});

describe("jobRef", () => {
  it("is the last six characters, upper case, after a #", () => {
    expect(jobRef("o1700-abc123")).toBe("#ABC123");
  });
});

describe("itemSummary", () => {
  it("is empty with no items", () => {
    expect(itemSummary([])).toBe("");
  });
  it("names a single item and its quantity", () => {
    expect(itemSummary([{ itemName: "Bluetooth earbuds", quantity: 2 }])).toBe("Bluetooth earbuds · 2 items");
    expect(itemSummary([{ itemName: "Dress", quantity: 1 }])).toBe("Dress · 1 item");
  });
  it("says how many more when there are several lines", () => {
    expect(itemSummary([{ itemName: "Dress", quantity: 1 }, { itemName: "Belt", quantity: 3 }])).toBe("Dress and 1 more · 4 items");
  });
});

describe("isSlideDone", () => {
  it("is done at 90% of the track or more", () => {
    expect(isSlideDone(90, 100)).toBe(true);
    expect(isSlideDone(100, 100)).toBe(true);
    expect(isSlideDone(89, 100)).toBe(false);
  });
  it("is never done on a track with no length", () => {
    expect(isSlideDone(10, 0)).toBe(false);
  });
});
