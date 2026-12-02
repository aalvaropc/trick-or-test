import { describe, expect, it } from "vitest";
import { hatchDefs, hatchId } from "../../src/bestiary/hatch.js";

describe("hatch pattern", () => {
  it("38.1 the pattern at L is 7 by 7 with a line of width 1.2 and at M is 11 by 11 with a line of width 2", () => {
    const l = hatchDefs("p", "L");
    expect(l).toContain('width="7" height="7"');
    expect(l).toContain('y2="7"');
    expect(l).toContain('stroke-width="1.2"');
    const m = hatchDefs("p", "M");
    expect(m).toContain('width="11" height="11"');
    expect(m).toContain('y2="11"');
    expect(m).toContain('stroke-width="2"');
  });

  it("40.6 the pattern has patternUnits userSpaceOnUse, patternTransform rotate(35) and one line stroked in mist", () => {
    const defs = hatchDefs("p", "L");
    expect(defs).toContain('patternUnits="userSpaceOnUse"');
    expect(defs).toContain('patternTransform="rotate(35)"');
    expect(defs.match(/<line /g)).toHaveLength(1);
    expect(defs).toContain('stroke="#7A8699"');
    expect(defs).toContain('<pattern id="p"');
  });

  it("37.5 hatchId is shade-<fnv1a32 of the seed in hexadecimal>-<level>", () => {
    expect(hatchId("abc", "L")).toBe("shade-1a47e90b-L");
    expect(hatchId("abc", "M")).toBe("shade-1a47e90b-M");
  });

  it("37.5 two levels give two identifiers for one seed", () => {
    expect(hatchId("abc", "L")).not.toBe(hatchId("abc", "M"));
  });
});
