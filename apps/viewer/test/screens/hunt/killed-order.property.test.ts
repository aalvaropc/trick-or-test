// Feature: bestiary-story, Property 37: The killed-list reordering is a stable three-bucket partition
// Validates: Requirements 31.9
import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import type { Mutant } from "../../../src/loader/run-model.js";
import { orderKilledList } from "../../../src/screens/hunt/killed-order.js";
import { mutant, runModel } from "../verdict/model-fixtures.js";

const SPECIES_ORDER: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];

const CRITERIA = ["1.1", "1.2", "2.1", "2.2", "3.1"];

type Kind = { kind: "planted"; criterion: string } | { kind: "stray"; species: Species };

const kindArb: fc.Arbitrary<Kind> = fc.oneof(
  fc.constantFrom(...CRITERIA).map((criterion) => ({ kind: "planted" as const, criterion })),
  fc.constantFrom(...SPECIES_ORDER).map((species) => ({ kind: "stray" as const, species })),
);

const scenario = fc.record({
  coverageOrder: fc.shuffledSubarray(CRITERIA, { minLength: 0, maxLength: CRITERIA.length }),
  kinds: fc.array(kindArb, { maxLength: 30 }),
  unknownCount: fc.integer({ min: 0, max: 8 }),
  length: fc.oneof(fc.constantFrom(0, 1, 12, 13), fc.integer({ min: 0, max: 40 })),
});

describe("Property 37", () => {
  it("31.9 the result is a stable three-bucket partition and a permutation of the input", () => {
    fc.assert(
      fc.property(scenario, fc.array(fc.nat(), { minLength: 40, maxLength: 40 }), (s, picks) => {
        const mutants: Mutant[] = s.kinds.map((k, i) =>
          k.kind === "planted"
            ? mutant(`k${i}`, { requirement: k.criterion })
            : { ...mutant(`k${i}`), species: k.species },
        );
        const known = mutants.map((m) => m.id);
        const unknown = Array.from({ length: s.unknownCount }, (_, i) => `u${i}`);
        const pool = [...known, ...unknown];
        const input =
          pool.length === 0
            ? []
            : Array.from({ length: s.length }, (_, i) => pool[(picks[i] ?? 0) % pool.length] ?? "");
        const run = runModel({
          coverage: s.coverageOrder.map((criterion) => ({ criterion, status: "guarded" })),
          mutants,
        });

        const result = orderKilledList(input, run);

        expect([...result].sort()).toEqual([...input].sort());

        const byId = new Map(mutants.map((m) => [m.id, m]));
        const bucketOf = (id: string): number => {
          const m = byId.get(id);
          if (m === undefined) return 2;
          return m.requirement !== undefined && s.coverageOrder.includes(m.requirement) ? 0 : 1;
        };
        const buckets = result.map(bucketOf);
        expect(buckets).toEqual([...buckets].sort((a, b) => a - b));

        const keyOf = (id: string): number => {
          const m = byId.get(id);
          if (m === undefined) return 0;
          return bucketOf(id) === 0
            ? s.coverageOrder.indexOf(m.requirement ?? "")
            : SPECIES_ORDER.indexOf(m.species);
        };
        for (let b = 0; b < 3; b++) {
          const inBucket = result.filter((id) => bucketOf(id) === b);
          const keys = inBucket.map(keyOf);
          expect(keys).toEqual([...keys].sort((x, y) => x - y));
          // stability: within equal keys, ids keep the relative order of the input
          const expected = input
            .filter((id) => bucketOf(id) === b)
            .map((id, index) => ({ id, index, key: keyOf(id) }))
            .sort((x, y) => x.key - y.key || x.index - y.index)
            .map((x) => x.id);
          expect(inBucket).toEqual(expected);
        }
      }),
    );
  });
});
