import { describe, expect, it } from "vitest";
import { codeSkipped } from "./staff";

describe("skipping the staff code", () => {
  it("works only when asked for on a development server", () => {
    const on = { STAFF_SKIP_CODE: "1", NODE_ENV: "development" };
    expect(codeSkipped(on)).toBe(true);
    expect(codeSkipped({ ...on, NODE_ENV: "production" })).toBe(false);
    expect(codeSkipped({ ...on, VERCEL: "1" })).toBe(false);
    expect(codeSkipped({ NODE_ENV: "development" })).toBe(false);
  });
});
