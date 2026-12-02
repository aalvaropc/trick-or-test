// Feature: bestiary-story, Property 31: The paragraph and the timeline are drawn together
import { cleanup } from "@testing-library/react";
import fc from "fast-check";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { renderHunt, richHistory, richRun, withHistory } from "../hunt-harness.js";

afterEach(cleanup);

const base = richRun();
const pool = richHistory(base);

// A Run with 0 to 4 Records taken from the pool, or no Run at all.
const runs = fc.option(
  fc
    .subarray(pool, { minLength: 0, maxLength: pool.length })
    .map((records: HistoryRecord[]) => withHistory(base, records)),
  { nil: undefined },
);

describe("Property 31", () => {
  it("30.5 30.6 the paragraph no history was loaded is drawn if and only if the Run holds no Record, and then no ol, li, legend or foot", () => {
    fc.assert(
      fc.property(runs, (model) => {
        const { container, unmount } = renderHunt(model);
        const records = model?.history.length ?? 0;
        const paragraphs = [...container.querySelectorAll("main p")].map((p) => p.textContent);
        expect(paragraphs.includes("no history was loaded")).toBe(records === 0);
        const lead = container.querySelector("p.hunt__lead");
        expect(lead !== null).toBe(records > 0);
        if (records === 0) {
          expect(container.querySelector("ol")).toBeNull();
          expect(container.querySelector("li")).toBeNull();
          expect(container.querySelector(".hunt__legend")).toBeNull();
          expect(container.querySelector(".hunt__foot")).toBeNull();
        } else {
          expect(container.querySelectorAll("ol.hunt__timeline > li")).toHaveLength(records);
        }
        unmount();
      }),
    );
  });
});
