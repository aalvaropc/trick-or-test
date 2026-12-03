import { describe, expect, it } from "vitest";
import { type BarScreen, barLinks } from "../../src/app/bar-links.js";

const SCREENS: BarScreen[] = ["landing", "verdict", "specimen", "hunt", "plain", "bestiary"];

describe("bar links", () => {
  it("13.1 with a Run the links are Verdict, History, Plain view and Bestiary with their targets", () => {
    const links = barLinks("landing", true);
    expect(links.map((l) => [l.label, l.href])).toEqual([
      ["Verdict", "#/verdict"],
      ["History", "#/hunt"],
      ["Plain view", "#/plain"],
      ["Bestiary", "#/bestiary"],
    ]);
  });

  it("13.2 without a Run the links are Plain view and Bestiary", () => {
    expect(barLinks("verdict", false).map((l) => [l.label, l.href])).toEqual([
      ["Plain view", "#/plain"],
      ["Bestiary", "#/bestiary"],
    ]);
  });

  it("13.3 the shown Verdict, Hunt, Plain view or Bestiary carries the current flag", () => {
    const current = (screen: BarScreen) =>
      barLinks(screen, true)
        .filter((l) => l.current)
        .map((l) => l.label);
    expect(current("verdict")).toEqual(["Verdict"]);
    expect(current("hunt")).toEqual(["History"]);
    expect(current("plain")).toEqual(["Plain view"]);
    expect(current("bestiary")).toEqual(["Bestiary"]);
    expect(barLinks("plain", false).map((l) => l.current)).toEqual([true, false]);
    expect(barLinks("bestiary", false).map((l) => l.current)).toEqual([false, true]);
  });

  it("13.4 the Landing and the Specimen mark none", () => {
    for (const screen of ["landing", "specimen"] as const) {
      for (const hasRun of [true, false]) {
        expect(barLinks(screen, hasRun).some((l) => l.current)).toBe(false);
      }
    }
  });

  it("13.11 the twelve combinations of six screens and two states hold the links of 57.1 or 57.2, at most one current, and one only where 57.7 says", () => {
    let combinations = 0;
    for (const screen of SCREENS) {
      for (const hasRun of [true, false]) {
        combinations += 1;
        const links = barLinks(screen, hasRun);
        expect(links.map((l) => l.label)).toEqual(
          hasRun ? ["Verdict", "History", "Plain view", "Bestiary"] : ["Plain view", "Bestiary"],
        );
        const flagged = links.filter((l) => l.current).length;
        expect(flagged).toBeLessThanOrEqual(1);
        if (hasRun) {
          expect(flagged).toBe(["verdict", "hunt", "plain", "bestiary"].includes(screen) ? 1 : 0);
        } else {
          expect(flagged).toBe(["plain", "bestiary"].includes(screen) ? 1 : 0);
        }
      }
    }
    expect(combinations).toBe(12);
  });
});
