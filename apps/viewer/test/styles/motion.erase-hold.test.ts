import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const sheets = readStyleSheets();
const motion = sheets["motion.css"] ?? "";
const rules = parseRules(motion);

const ERASE = ".creature--erasing svg [data-kind]";
const flat = (value: string | undefined): string => (value ?? "").replace(/\s+/g, " ").trim();
const frames = (name: string) => rules.filter((r) => r.context.join() === `@keyframes ${name}`);

describe("erase-on-switch: the erase rule holds its last frame", () => {
  it("1.4 the erase rule keeps erase-to-bones, 600ms, linear and one iteration, and holds its last keyframe", () => {
    const rule = rules.filter((r) => r.selector === ERASE && r.context.length === 0);
    expect(rule).toHaveLength(1);
    expect(flat(rule[0]?.declarations.animation)).toBe("erase-to-bones 600ms linear 1 forwards");
  });

  it("1.4 the keyframes of the erase are unchanged: fill opacity 1 to 0, stroke width 3px to 1.5px", () => {
    expect(frames("erase-to-bones")).toHaveLength(2);
    expect(frames("erase-to-bones").find((f) => f.selector === "from")?.declarations).toEqual({
      "fill-opacity": "1",
      "stroke-width": "3px",
    });
    expect(frames("erase-to-bones").find((f) => f.selector === "to")?.declarations).toEqual({
      "fill-opacity": "0",
      "stroke-width": "1.5px",
    });
  });

  it("1.14 motion.css holds the same eight keyframes as before the spec", () => {
    const names = [...motion.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]).sort();
    expect(names).toEqual([
      "creature-appear",
      "decay-in",
      "decay-out",
      "erase-to-bones",
      "screen-in",
      "screen-out",
      "wake-in",
      "wake-out",
    ]);
  });

  it("1.9 the reduced-motion block still sets animation none on every element", () => {
    const reduce = rules.filter(
      (r) =>
        r.context.join() === "@media (prefers-reduced-motion: reduce)" && r.selector.includes("*"),
    );
    expect(reduce.length).toBeGreaterThan(0);
    expect(flat(reduce[0]?.declarations.animation)).toBe("none !important");
  });
});
