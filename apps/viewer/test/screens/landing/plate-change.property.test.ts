// Feature: bestiary-story, Property 47: The Step motion fires for the two forward changes only
// **Validates: Requirements 52.1, 52.2, 52.4, 52.5, 52.11**
import { act, cleanup, render } from "@testing-library/react";
import fc from "fast-check";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreaturePlate } from "../../../src/screens/landing/CreaturePlate.js";
import { plateChange } from "../../../src/screens/landing/plate-change.js";
import type { Step } from "../../../src/screens/landing-text.js";

// The duration comes from a style sheet, which jsdom does not load: stub the adapter only.
vi.mock("../../../src/app/motion-tokens.js", () => ({ readMotionMs: () => 540 }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const stepArb = fc.constantFrom<Step>("broken", "unnoticed", "caught");

const expected = (from: Step, to: Step): "wake" | "decay" | "none" =>
  from === "broken" && to === "unnoticed"
    ? "wake"
    : from === "unnoticed" && to === "caught"
      ? "decay"
      : "none";

describe("Property 47", () => {
  it("52.1 52.2 52.4 for any pair, wake only for Broken to Unnoticed and decay only for Unnoticed to Caught", () => {
    fc.assert(
      fc.property(stepArb, stepArb, (from, to) => {
        expect(plateChange(from, to)).toBe(expected(from, to));
      }),
    );
  });

  it("52.11 over any sequence the forward results equal the forward consecutive pairs", () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 0, maxLength: 12 }), (steps) => {
        let results = 0;
        let forward = 0;
        for (let i = 1; i < steps.length; i += 1) {
          const from = steps[i - 1] as Step;
          const to = steps[i] as Step;
          if (plateChange(from, to) !== "none") results += 1;
          if (
            (from === "broken" && to === "unnoticed") ||
            (from === "unnoticed" && to === "caught")
          ) {
            forward += 1;
          }
        }
        expect(results).toBe(forward);
      }),
    );
  });

  it("52.5 for any Step change on the plate, one svg remains once the change has ended", () => {
    fc.assert(
      fc.property(stepArb, stepArb, (from, to) => {
        vi.useFakeTimers();
        const plate = (step: Step) =>
          createElement(CreaturePlate, {
            step,
            species: "Oathbreaker",
            seed: "oath-7.4-floor",
            mutant: {},
            criterionId: "7.4",
          });
        const { container, rerender, unmount } = render(plate(from));
        rerender(plate(to));
        act(() => {
          vi.advanceTimersByTime(540);
        });
        expect(container.querySelectorAll("svg")).toHaveLength(1);
        unmount();
        vi.useRealTimers();
      }),
    );
  });
});
