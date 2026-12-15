import { describe, expect, it } from "vitest";
import type { Delivery } from "@/lib/mock-data/deliveries";
import { MIN_SAMPLE, percentText, riderRecord } from "./riderRecord";

const T = 1_800_000_000_000;
const MIN = 60_000;

// A delivered trip: accepted at T, 10 minutes estimated, finished `tookMin` minutes later.
function trip(id: string, tookMin: number, over: Partial<Delivery> = {}): Delivery {
  return {
    id,
    orderGroupId: `g-${id}`,
    riderId: "r1",
    status: "delivered",
    etaMinutes: 10,
    declinedBy: [],
    history: [
      { status: "heading_to_pickup", at: T },
      { status: "delivered", at: T + tookMin * MIN },
    ],
    ...over,
  } as Delivery;
}

function skipped(id: string, over: Partial<Delivery> = {}): Delivery {
  return { id, orderGroupId: `g-${id}`, riderId: null, status: "offered", etaMinutes: 10, declinedBy: ["r1"], history: [], ...over } as Delivery;
}

describe("riderRecord", () => {
  it("counts a trip finished within its estimate as on time", () => {
    const r = riderRecord([trip("a", 9), trip("b", 10), trip("c", 11)], "r1");
    expect(r.onTime).toEqual({ percent: 67, of: 3 });
  });

  it("shows no percentage until there are enough trips", () => {
    const r = riderRecord([trip("a", 30)], "r1");
    expect(MIN_SAMPLE).toBe(3);
    expect(r.onTime.percent).toBeNull();
    expect(percentText(r.onTime)).toBe("—");
  });

  it("works out acceptance from jobs taken against jobs skipped", () => {
    const list = [trip("a", 5), trip("b", 5), trip("c", 5), skipped("d")];
    expect(riderRecord(list, "r1").acceptance).toEqual({ percent: 75, of: 4 });
  });

  it("counts a job handed back after it was taken, but not a plain decline", () => {
    const handedBack = skipped("h", {
      history: [
        { status: "offered", at: T },
        { status: "heading_to_pickup", at: T + MIN },
        { status: "offered", at: T + 2 * MIN, by: "rider" },
      ],
    });
    const r = riderRecord([handedBack, skipped("p")], "r1");
    expect(r.handedBack).toBe(1);
  });

  it("ignores other riders' trips and an empty list", () => {
    expect(riderRecord([trip("a", 5, { riderId: "r2" })], "r1")).toEqual({
      onTime: { percent: null, of: 0 },
      acceptance: { percent: null, of: 0 },
      handedBack: 0,
    });
    expect(percentText({ percent: 98, of: 50 })).toBe("98%");
  });
});
