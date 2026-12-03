// Feature: bestiary-story, Property 49: The counts of the entries add up to the counts of the Run
// Feature: bestiary-story, Property 50: The Examples and the Reading bug follow the order of the Glossary
// **Validates: Requirements 58.5, 59.7, 59.10, 60.4**
import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import type { Mutant } from "../../../src/loader/run-model.js";
import {
  buildBestiaryView,
  exampleOf,
  readingBugOf,
} from "../../../src/screens/bestiary/bestiary-view.js";
import { mutant, runModel } from "../verdict/model-fixtures.js";

const SPECIES: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];
const COUNTED = new Set(["survivor", "killed", "in-the-dark"]);

const mutantsArb: fc.Arbitrary<Mutant[]> = fc
  .array(
    fc.record({
      requirement: fc.constantFrom(undefined, undefined, "1.1", "2.3"),
      state: fc.constantFrom("survivor", "killed", "in-the-dark", "ghost", "not-counted"),
      species: fc.constantFrom(...SPECIES),
    }),
    { maxLength: 24 },
  )
  .map((list) =>
    list.map(({ requirement, state, species }, i) => ({
      ...mutant(`m${i}`, { requirement, state, line: i + 1 }),
      // A species read from the Verdict_File may disagree with the criterion id, so a planted bug
      // takes any species. A stray is never an Oathbreaker: `speciesOf` gives that species only to
      // a Spec_Mutant, and no Stray row of the Verdict draws it.
      species:
        requirement === undefined && species === "Oathbreaker"
          ? ("Unclassified" as Species)
          : species,
    })),
  );

const candidates = (mutants: readonly Mutant[], species: Species): Mutant[] =>
  mutants.filter(
    (m) =>
      COUNTED.has(m.state) &&
      (species === "Oathbreaker"
        ? m.requirement !== undefined
        : m.requirement === undefined && m.species === species),
  );

describe("Property 49: The counts of the entries add up to the counts of the Run", () => {
  it("59.10 60.4 the stray entries add up to the counted strays, the Oathbreaker to the planted bugs, each entry to its total and the cards to the mutants in the four states", () => {
    fc.assert(
      fc.property(mutantsArb, (mutants) => {
        const view = buildBestiaryView(runModel({ mutants }), undefined);
        const all = view.groups.flatMap((g) => g.entries);
        const strays = all.filter((e) => e.species !== "Oathbreaker");
        const oath = all.find((e) => e.species === "Oathbreaker");
        const countedStrays = mutants.filter(
          (m) => m.requirement === undefined && COUNTED.has(m.state),
        );
        const planted = mutants.filter((m) => m.requirement !== undefined && COUNTED.has(m.state));
        const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
        expect(sum(strays.map((e) => e.counts?.total ?? 0))).toBe(countedStrays.length);
        expect(sum(strays.map((e) => e.counts?.caught ?? 0))).toBe(
          countedStrays.filter((m) => m.state === "killed").length,
        );
        expect(oath?.counts?.total ?? 0).toBe(planted.length);
        expect(oath?.counts?.caught ?? 0).toBe(planted.filter((m) => m.state === "killed").length);
        for (const e of all) {
          if (e.counts === undefined) continue;
          expect(e.counts.total).toBeGreaterThanOrEqual(1);
          expect(e.counts.caught + e.counts.through).toBe(e.counts.total);
        }
        const cards = view.states.cards.map((c) => c.inThisRun?.count ?? -1);
        expect(cards.every((n) => n >= 0)).toBe(true);
        expect(sum(cards)).toBe(mutants.filter((m) => m.state !== "not-counted").length);
      }),
    );
  });
});

describe("Property 50: The Examples and the Reading bug follow the order of the Glossary", () => {
  it("58.5 59.10 each Example is the first survivor, else the first in the dark, else the first killed, of its candidates", () => {
    fc.assert(
      fc.property(mutantsArb, (mutants) => {
        const run = runModel({ mutants });
        const view = buildBestiaryView(run, undefined);
        for (const species of SPECIES) {
          const pool = candidates(mutants, species);
          const expected =
            pool.find((m) => m.state === "survivor") ??
            pool.find((m) => m.state === "in-the-dark") ??
            pool.find((m) => m.state === "killed");
          expect(exampleOf(run, species)?.id, species).toBe(expected?.id);
          const entry = view.groups.flatMap((g) => g.entries).find((e) => e.species === species);
          expect(entry?.example?.id, species).toBe(expected?.id);
          expect(entry?.plate.seed, species).toBe(expected?.id ?? "bestiary");
        }
        const reading = readingBugOf(run);
        expect(reading?.id).toBe(exampleOf(run, "Oathbreaker")?.id);
        const plantedCounted = mutants.some(
          (m) => m.requirement !== undefined && COUNTED.has(m.state),
        );
        expect(reading !== undefined).toBe(plantedCounted);
        if (mutants.some((m) => m.requirement !== undefined && m.state === "survivor")) {
          expect(reading?.state).toBe("survivor");
        }
        expect(view.reading.plate.seed).toBe(reading?.id ?? "bestiary");
      }),
    );
  });
});
