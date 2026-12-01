// Feature: bestiary-story, Property 19: Strays add up
import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, it } from "vitest";
import { buildStrayRows, LINK_LIMIT, SQUARE_LIMIT } from "../../../src/screens/verdict/strays.js";
import { type MutantState, mutant, runModel } from "./model-fixtures.js";

const speciesArb = fc.constantFrom<Species>(
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Unclassified",
);
const stateArb = fc.constantFrom<MutantState>(
  "killed",
  "survivor",
  "in-the-dark",
  "ghost",
  "not-counted",
);
const mutantArb = fc.record({
  species: speciesArb,
  state: stateArb,
  spec: fc.boolean(),
  file: fc.constantFrom("src/a.ts", "src/b.ts"),
  line: fc.integer({ min: 1, max: 50 }),
});

describe("Property 19: Strays add up", () => {
  it("19 squares, counts and links add up for any Run_Model", () => {
    // **Validates: Requirements 16.22, 16.23, 16.24, 16.25**
    fc.assert(
      fc.property(fc.array(mutantArb, { maxLength: 260 }), (specs) => {
        const mutants = specs.map((s, i) => ({
          ...mutant(`m${i}`, {
            state: s.state,
            file: s.file,
            line: s.line,
            requirement: s.spec ? "1.1" : undefined,
          }),
          species: s.species,
        }));
        const isStray = (m: (typeof mutants)[number]) =>
          m.requirement === undefined &&
          (m.state === "killed" || m.state === "survivor" || m.state === "in-the-dark");
        const strays = mutants.filter(isStray);
        const rows = buildStrayRows(runModel({ mutants }));

        let squares = 0;
        let more = 0;
        let total = 0;
        let caught = 0;
        for (const row of rows) {
          const sq = row.squares.caught + row.squares.through;
          if (sq > SQUARE_LIMIT || row.links.length > LINK_LIMIT) return false;
          if (row.squares.through !== Math.min(row.gotThrough, SQUARE_LIMIT)) return false;
          if (row.moreLinks !== row.gotThrough - row.links.length) return false;
          squares += sq;
          more += row.moreSquares;
          total += row.total;
          caught += row.caught;
        }
        const killed = strays.filter((m) => m.state === "killed").length;
        return squares + more === strays.length && total === strays.length && caught === killed;
      }),
    );
  });
});
