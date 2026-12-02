import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const CLOSED = { closedEyeSurvivor: true } as const;
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "Math.min(a, b)",
  replacement: "Math.max(a, b)",
};

const lidPaths = (svg: string): string[] =>
  [...svg.matchAll(/<path data-kind="eye" d="([^"]*)"/g)].map((m) => m[1] as string);

describe("Impostor lids", () => {
  it("39.4 the lids of Impostor at L and M are two curves of 8.1 on each side of the eye", () => {
    for (const size of [320, 96]) {
      expect(lidPaths(creature("Impostor", "s", "survivor", mutant, size, CLOSED))).toEqual([
        "M61.9 90 Q70 97.2 78.1 90",
        "M93.9 90 Q102 97.2 110.1 90",
      ]);
    }
  });

  it("39.4 the lids of Impostor at S are two curves of 9 on each side of the eye", () => {
    expect(lidPaths(creature("Impostor", "s", "survivor", mutant, 48, CLOSED))).toEqual([
      "M61 100 Q70 108 79 100",
      "M93 100 Q102 108 111 100",
    ]);
  });
});

describe("Unclassified lids", () => {
  it("39.4 the lids of Unclassified at L and M are two curves of 9 on each side of the eye", () => {
    for (const size of [320, 96]) {
      expect(lidPaths(creature("Unclassified", "s", "survivor", mutant, size, CLOSED))).toEqual([
        "M69 129 Q78 137 87 129",
        "M113 129 Q122 137 131 129",
      ]);
    }
  });

  it("39.4 the lids of Unclassified at S are two curves of 8.1 on each side of the eye", () => {
    expect(lidPaths(creature("Unclassified", "s", "survivor", mutant, 48, CLOSED))).toEqual([
      "M67.9 131 Q76 138.2 84.1 131",
      "M115.9 131 Q124 138.2 132.1 131",
    ]);
  });
});
