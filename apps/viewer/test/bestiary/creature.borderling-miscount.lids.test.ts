import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const CLOSED = { closedEyeSurvivor: true } as const;
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a >= b",
  replacement: "a > b",
};

const lidPaths = (svg: string): string[] =>
  [...svg.matchAll(/<path data-kind="eye" d="([^"]*)"/g)].map((m) => m[1] as string);

describe("Borderling lids", () => {
  it("39.4 the lids of Borderling at L and M are two curves of 8.1 on each side of the eye", () => {
    for (const size of [320, 96]) {
      expect(lidPaths(creature("Borderling", "s", "survivor", mutant, size, CLOSED))).toEqual([
        "M69.9 56 Q78 63.2 86.1 56",
        "M113.9 56 Q122 63.2 130.1 56",
      ]);
    }
  });

  it("39.4 the lids of Borderling at S are two curves of 9 on each side of the eye", () => {
    expect(lidPaths(creature("Borderling", "s", "survivor", mutant, 48, CLOSED))).toEqual([
      "M69 54 Q78 62 87 54",
      "M113 54 Q122 62 131 54",
    ]);
  });
});

describe("Miscount lids", () => {
  it("39.4 the large lid of Miscount at L and M is 8.1 wide on each side of the eye", () => {
    for (const size of [320, 96]) {
      const lids = lidPaths(creature("Miscount", "s", "survivor", mutant, size, CLOSED));
      expect(lids).toHaveLength(2);
      expect(lids[0]).toBe("M130.9 71 Q139 78.2 147.1 71");
    }
  });

  it("39.4 the small lid of Miscount at L and M hangs 4.4 under the eye at 67", () => {
    for (const size of [320, 96]) {
      const lids = lidPaths(creature("Miscount", "s", "survivor", mutant, size, CLOSED));
      expect(lids[1]).toMatch(/^M154(?:\.1)? 67 Q159 71\.4 (?:163\.9|164) 67$/);
    }
  });

  it("39.4 the lids of Miscount at S are 8.1 and 4.5 on each side of the eye", () => {
    expect(lidPaths(creature("Miscount", "s", "survivor", mutant, 48, CLOSED))).toEqual([
      "M130.9 72 Q139 79.2 147.1 72",
      "M155.5 67 Q160 71 164.5 67",
    ]);
  });
});
