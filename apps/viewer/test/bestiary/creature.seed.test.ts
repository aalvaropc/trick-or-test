import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

const ids = (svg: string): string[] => [...svg.matchAll(/shade-[0-9a-f]+-[LMS]/g)].map((m) => m[0]);

describe("creature seed", () => {
  it("37.1 identical arguments give identical strings", () => {
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      expect(creature("Two-Face", "seed-1", state, mutant, 320)).toBe(
        creature("Two-Face", "seed-1", state, mutant, 320),
      );
    }
  });

  it("37.5 the hatch identifier is shade-<hex>-<level>", () => {
    const svg = creature("Two-Face", "seed-1", "survivor", mutant, 320);
    expect(ids(svg).length).toBeGreaterThanOrEqual(2);
    for (const id of ids(svg)) expect(id).toMatch(/^shade-[0-9a-f]{1,8}-L$/);
    expect(creature("Two-Face", "seed-1", "survivor", mutant, 96)).toMatch(
      /<pattern id="shade-[0-9a-f]{1,8}-M"/,
    );
  });

  it("37.5 two creatures of different levels get different identifiers", () => {
    const large = ids(creature("Two-Face", "seed-1", "survivor", mutant, 320))[0];
    const medium = ids(creature("Two-Face", "seed-1", "survivor", mutant, 96))[0];
    expect(large).toBeDefined();
    expect(medium).toBeDefined();
    expect(large).not.toBe(medium);
  });

  it("37.5 two seeds differ only in the identifier and the places that use it", () => {
    const a = creature("Two-Face", "seed-1", "survivor", mutant, 320);
    const b = creature("Two-Face", "seed-2", "survivor", mutant, 320);
    expect(a).not.toBe(b);
    const mask = (svg: string): string => svg.replace(/shade-[0-9a-f]+-[LMS]/g, "ID");
    expect(mask(a)).toBe(mask(b));
  });
});
