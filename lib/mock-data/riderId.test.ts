import { describe, it, expect } from "vitest";
import { namesLookAlike, riderIdStatusLabels, riderIdTypeLabels } from "./riderId";

describe("do the profile name and the ID name look like the same person", () => {
  it("accepts an initial, a first part, a different order and different capitals", () => {
    expect(namesLookAlike("Kojo M", "Kojo Mensah")).toBe(true);
    expect(namesLookAlike("Kojo", "Kojo Mensah")).toBe(true);
    expect(namesLookAlike("Mensah Kojo", "KOJO MENSAH")).toBe(true);
    expect(namesLookAlike("Kojo Mensah", "Kojo Kwame Mensah")).toBe(true);
    expect(namesLookAlike("Ama Serwaa", "AMA SERWAA ASARE")).toBe(true);
  });
  it("ignores accents and punctuation", () => {
    expect(namesLookAlike("Esi Boateng", "Ési Boáteng")).toBe(true);
    expect(namesLookAlike("Kofi-Yaw", "Kofi Yaw Owusu")).toBe(true);
  });
  it("flags names that don't fit", () => {
    expect(namesLookAlike("Kojo Rider", "Kojo Mensah")).toBe(false);
    expect(namesLookAlike("Kwame Mensah", "Kojo Mensah")).toBe(false);
    expect(namesLookAlike("Yaw", "Kojo Mensah")).toBe(false);
  });
  it("never says yes to nothing", () => {
    expect(namesLookAlike("", "Kojo Mensah")).toBe(false);
    expect(namesLookAlike("Kojo", "")).toBe(false);
    expect(namesLookAlike("123", "Kojo")).toBe(false);
  });
});

describe("labels", () => {
  it("cover every kind of ID and every status", () => {
    expect(Object.keys(riderIdTypeLabels).sort()).toEqual(["drivers_licence", "ghana_card", "passport", "voter_id"].sort());
    expect(Object.keys(riderIdStatusLabels).sort()).toEqual(["approved", "none", "pending", "rejected"]);
  });
});
