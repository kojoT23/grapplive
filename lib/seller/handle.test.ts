import { describe, it, expect } from "vitest";
import {
  HANDLE_CHANGE_LIMIT,
  HANDLE_MAX,
  handleProblem,
  handleTaken,
  normalizeHandle,
  recentHandleChanges,
  resolveHandle,
  sampleSellerIdForHandle,
  suggestHandle,
  uniqueHandle,
  type HandleOwner,
} from "./handle";

describe("handle rules", () => {
  it("accepts lowercase letters, numbers and single hyphens", () => {
    for (const ok of ["ama", "ama-fashion-house", "shop24", "24hours", "a-b-c", "x".repeat(HANDLE_MAX)]) expect(handleProblem(ok)).toBeNull();
  });
  it("rejects bad ones with the reason", () => {
    expect(handleProblem("ab")).toBe("too_short");
    expect(handleProblem("")).toBe("too_short");
    expect(handleProblem("x".repeat(HANDLE_MAX + 1))).toBe("too_long");
    for (const bad of ["Ama", "ama fashion", "ama_fashion", "ama.fashion", "ama!", "amá-shop", "ama/shop"]) expect(handleProblem(bad)).toBe("characters");
    expect(handleProblem("-ama")).toBe("hyphen_edges");
    expect(handleProblem("ama-")).toBe("hyphen_edges");
    expect(handleProblem("ama--shop")).toBe("double_hyphen");
  });
  it("blocks reserved words, route names and anything posing as the company", () => {
    for (const r of ["admin", "dashboard", "sales", "checkout", "seller", "support", "storefront", "rider"]) expect(handleProblem(r)).toBe("reserved");
    for (const brand of ["grapplive", "grapplive-official", "my-grappstore", "the-grapplive-shop"]) expect(handleProblem(brand)).toBe("reserved");
  });
  it("tidies what was typed", () => {
    expect(normalizeHandle("  @Ama-Fashion  ")).toBe("ama-fashion");
  });
});

describe("suggesting a handle from the shop name", () => {
  it("makes a plain slug", () => {
    expect(suggestHandle("Ama's Fashion House")).toBe("amas-fashion-house");
    expect(suggestHandle("  Kojo   Electronics!! ")).toBe("kojo-electronics");
    expect(suggestHandle("Adjoa’s Beauty & Co.")).toBe("adjoas-beauty-co");
  });
  it("always gives something valid", () => {
    for (const name of ["", "!!", "A", "Éé", "Grapplive", "Admin", "x".repeat(80), "---"]) {
      const h = suggestHandle(name);
      expect(handleProblem(h), `${name} -> ${h}`).toBeNull();
    }
  });
  it("drops the company's own names instead of offering a handle that would be refused", () => {
    expect(suggestHandle("GRAPPlive Fashion")).toBe("fashion");
    expect(suggestHandle("Grapplive")).toBe("my-shop");
    expect(suggestHandle("The Grappstore Kids")).toBe("the-kids");
  });
  it("cuts long names without leaving a trailing hyphen", () => {
    const h = suggestHandle("a".repeat(29) + " bbbb");
    expect(h.length).toBeLessThanOrEqual(HANDLE_MAX);
    expect(h.endsWith("-")).toBe(false);
  });
});

const owners: HandleOwner[] = [
  { sellerId: "s1", current: "ama-new", previous: ["ama-old", "ama-older"] },
  { sellerId: "s2", current: "adjoa", previous: [] },
];

describe("who owns a handle", () => {
  it("finds the seller for a current handle", () => {
    expect(resolveHandle("adjoa", owners)).toEqual({ sellerId: "s2", current: "adjoa", isCurrent: true });
    expect(resolveHandle("  ADJOA ", owners)?.sellerId).toBe("s2");
  });
  it("still finds the seller for an old handle, and says it is old so the caller can move on", () => {
    expect(resolveHandle("ama-old", owners)).toEqual({ sellerId: "s1", current: "ama-new", isCurrent: false });
  });
  it("finds nobody for an unknown handle", () => {
    expect(resolveHandle("nobody", owners)).toBeNull();
  });
  it("counts old handles as taken, for everyone but their owner", () => {
    expect(handleTaken("ama-old", owners)).toBe(true);
    expect(handleTaken("ama-old", owners, "s2")).toBe(true);
    expect(handleTaken("ama-old", owners, "s1")).toBe(false); // their own, to take back
    expect(handleTaken("free-one", owners)).toBe(false);
  });
  it("finds the first free handle with a numbered ending that still fits", () => {
    expect(uniqueHandle("adjoa", owners)).toBe("adjoa-2");
    expect(uniqueHandle("free-one", owners)).toBe("free-one");
    const crowded: HandleOwner[] = [
      { sellerId: "a", current: "x".repeat(HANDLE_MAX), previous: [] },
      { sellerId: "b", current: `${"x".repeat(HANDLE_MAX - 2)}-2`, previous: [] },
    ];
    const next = uniqueHandle("x".repeat(HANDLE_MAX), crowded);
    expect(next.length).toBeLessThanOrEqual(HANDLE_MAX);
    expect(handleTaken(next, crowded)).toBe(false);
    expect(handleProblem(next)).toBeNull();
  });
});

describe("the change limit", () => {
  it("counts only changes inside the window", () => {
    const now = 100 * 24 * 60 * 60 * 1000;
    const day = 24 * 60 * 60 * 1000;
    expect(recentHandleChanges(undefined, now)).toBe(0);
    expect(recentHandleChanges([{ changedAt: now - 5 * day }, { changedAt: now - 29 * day }, { changedAt: now - 31 * day }], now)).toBe(2);
    expect(HANDLE_CHANGE_LIMIT).toBe(3);
  });
});

describe("sample sellers' handles", () => {
  it("finds a sample seller by handle", () => {
    expect(sampleSellerIdForHandle("ama-fashion-house")).toBe("s1");
    expect(sampleSellerIdForHandle("Adjoa-Beauty")).toBe("s2");
    expect(sampleSellerIdForHandle("nobody")).toBeUndefined();
  });
});
