import { describe, expect, it } from "vitest";
import { isStale } from "../../src/core/stale.js";

describe("isStale", () => {
  it("11.8 no input time is not stale", () => {
    expect(isStale(1000, [])).toBe(false);
  });

  it("11.8 an input time equal to or earlier than the verdict time is not stale", () => {
    expect(isStale(1000, [1000])).toBe(false);
    expect(isStale(1000, [999, 1])).toBe(false);
  });

  it("11.8 one input time later than the verdict time is stale", () => {
    expect(isStale(1000, [999, 1001])).toBe(true);
  });
});
