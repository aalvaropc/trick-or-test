// Feature: bestiary-story, Property 27: Same-line strays never include the bug itself or an uncounted mutant
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Mutant } from "../../../src/loader/run-model.js";
import {
  buildStrayCountSentence,
  sameLineStrays,
} from "../../../src/screens/specimen/same-line-strays.js";

const mutants = fc
  .array(
    fc.record({
      file: fc.constantFrom("src/a.ts", "src/b.ts"),
      line: fc.integer({ min: 1, max: 3 }),
      endLine: fc.integer({ min: 1, max: 3 }),
      planted: fc.boolean(),
      state: fc.constantFrom("survivor", "killed", "in-the-dark", "ghost", "not-counted"),
    }),
    { maxLength: 25 },
  )
  .map((list) =>
    list.map(
      (o, i): Mutant => ({
        id: `m${i}`,
        file: o.file,
        location: { start: { line: o.line, column: 1 }, end: { line: o.endLine, column: 2 } },
        mutatorName: "EqualityOperator",
        reportStatus: "Survived",
        statusReason: undefined,
        original: undefined,
        replacement: ">",
        requirement: o.planted ? ("4.3" as Mutant["requirement"]) : undefined,
        verdictEntry: undefined,
        species: "Borderling",
        state: o.state as Mutant["state"],
      }),
    ),
  );

describe("sameLineStrays properties", () => {
  it("24.9 24.11 no row is a ghost, a not-counted mutant or a planted bug, and the count matches the sentence", () => {
    fc.assert(
      fc.property(mutants, fc.integer({ min: 1, max: 3 }), (list, line) => {
        const rows = sameLineStrays(
          { kind: "planted", criterionId: "4.3" },
          "src/a.ts",
          line,
          line,
          list,
        );
        const ids = rows.map((r) => decodeURIComponent(r.href.slice("#/mutant/".length)));
        for (const id of ids) {
          const m = list.find((x) => x.id === id);
          expect(m?.requirement).toBeUndefined();
          expect(["survivor", "killed", "in-the-dark"]).toContain(m?.state);
        }
        const expected = list.filter(
          (m) =>
            m.requirement === undefined &&
            ["survivor", "killed", "in-the-dark"].includes(m.state) &&
            m.file === "src/a.ts" &&
            m.location.start.line === line &&
            m.location.end.line === line,
        ).length;
        expect(rows).toHaveLength(expected);
        const sentence = buildStrayCountSentence(rows.length);
        const stated =
          rows.length === 0
            ? "no change"
            : rows.length === 1
              ? "1 change"
              : `${rows.length} changes`;
        expect(sentence).toBe(`StrykerJS made ${stated} on this line in this run.`);
      }),
    );
  });
});
