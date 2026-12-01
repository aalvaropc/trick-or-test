import { describe, expect, it } from "vitest";
import type { Numbers } from "../../../src/screens/landing-select-star.js";
import { type Step, stepHeading, stepHeadingParts } from "../../../src/screens/landing-text.js";

const nums = (over: Partial<Numbers> = {}): Numbers => ({
  baseline: 47,
  newTests: 8,
  killed: 3,
  guardedBefore: 5,
  guardedAfter: 6,
  ...over,
});
const STEPS: readonly Step[] = ["broken", "unnoticed", "caught"];
const STORY = { brokenHeading: "We removed one guard." };

describe("landing heading parts", () => {
  it("12.15 stepHeadingParts joins to the string of stepHeading on every Step", () => {
    for (const n of [
      nums(),
      nums({ newTests: 1, killed: 1 }),
      nums({ killed: 0 }),
      nums({ killed: 1 }),
    ]) {
      for (const story of [undefined, STORY]) {
        for (const step of STEPS) {
          const { plain, emphasis } = stepHeadingParts(step, n, story);
          expect(plain + (emphasis ?? ""), `${step}`).toBe(stepHeading(step, n, story));
        }
      }
    }
  });

  it("12.15 only the Unnoticed heading has an emphasis part, and it is Nobody noticed.", () => {
    expect(stepHeadingParts("unnoticed", nums(), undefined).emphasis).toBe("Nobody noticed.");
    expect(stepHeadingParts("broken", nums(), STORY).emphasis).toBeUndefined();
    expect(stepHeadingParts("caught", nums(), STORY).emphasis).toBeUndefined();
  });
});
