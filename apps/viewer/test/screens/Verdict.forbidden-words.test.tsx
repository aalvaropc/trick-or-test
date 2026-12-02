import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { demoRun, fixtureRun, renderVerdict } from "./verdict-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const FORBIDDEN = [
  "monster",
  "false witness",
  "kill class",
  "skipped",
  "no mutant bred",
  "unattacked",
  "sealed test",
  "spec mutant",
];

const runs = [
  ["the committed fixture", () => fixtureRun()],
  ["the demo run before", () => demoRun("before")],
  ["the demo run after", () => demoRun("after")],
] as const;

describe("Verdict forbidden words", () => {
  for (const [name, make] of runs) {
    it(`19.8 none of monster, false witness, kill class, skipped, no mutant bred, unattacked, sealed test or spec mutant is in the visible text of ${name}`, () => {
      const { container } = renderVerdict(make());
      // textContent holds no attribute value, so data-seal="skipped" and the like are left out.
      const text = (container.textContent ?? "").toLowerCase();
      expect(text.length).toBeGreaterThan(100);
      const found = FORBIDDEN.filter((word) => text.includes(word));
      expect(found).toEqual([]);
    });
  }
});
