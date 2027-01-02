import { describe, expect, it } from "vitest";
import { useOnlineBag } from "./onlineBag";

describe("items ordered together", () => {
  it("sets, caps and removes quantities", () => {
    const { set } = useOnlineBag.getState();
    set("srv-a-p1", 2);
    set("srv-a-p2", 500);
    expect(useOnlineBag.getState().items).toEqual({ "srv-a-p1": 2, "srv-a-p2": 100 });
    set("srv-a-p1", 0);
    expect(Object.keys(useOnlineBag.getState().items)).toEqual(["srv-a-p2"]);
  });
});
