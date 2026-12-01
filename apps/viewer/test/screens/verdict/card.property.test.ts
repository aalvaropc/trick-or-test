// Feature: bestiary-story, Property 20: The card names the first promise that has a bug that got through
import fc from "fast-check";
import { describe, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import { chooseCard } from "../../../src/screens/verdict/card.js";
import { type MutantOptions, mutantsOf } from "./model-fixtures.js";

const criteria = ["1.1", "1.2", "2.1", "3.1"];
const mutantArb: fc.Arbitrary<MutantOptions> = fc.record({
  requirement: fc.constantFrom(undefined, ...criteria),
  state: fc.constantFrom("survivor", "killed", "in-the-dark", "ghost", "not-counted"),
});
const coverageArb = fc
  .array(fc.constantFrom("guarded", "unguarded", "unattacked"), { maxLength: 4 })
  .map((statuses) =>
    statuses.map(
      (status, i): SealEntry =>
        status === "unguarded"
          ? { criterion: criteria[i] as string, status, survivors: [] }
          : { criterion: criteria[i] as string, status },
    ),
  );
const entryArb = fc.array(fc.constantFrom("m0", "m1", "m2", "m3", "m4", "m5", "zz"), {
  maxLength: 4,
});
const timelineArb = fc.array(
  entryArb.map((ids) => ({ time: "t", gitCommit: "c", newlyKilledIds: ids, survivors: 0 })),
  { maxLength: 3 },
);

describe("Property 20: The card names the first promise that has a bug that got through", () => {
  it("20 case 1, case 2 and no card follow the first matching rule", () => {
    // **Validates: Requirements 15.1, 15.7**
    fc.assert(
      fc.property(
        coverageArb,
        fc.array(mutantArb, { maxLength: 6 }),
        timelineArb,
        (coverage, list, timeline) => {
          const mutants = mutantsOf(list);
          const choice = chooseCard(coverage, mutants, timeline);
          const unguarded = coverage.filter((e) => e.status === "unguarded");
          const gotThrough = (criterion: string, state: string) =>
            mutants.find((m) => m.requirement === criterion && m.state === state);
          const expected = unguarded.find(
            (e) => gotThrough(e.criterion, "survivor") ?? gotThrough(e.criterion, "in-the-dark"),
          );
          if (expected !== undefined) {
            const want =
              gotThrough(expected.criterion, "survivor") ??
              gotThrough(expected.criterion, "in-the-dark");
            if (choice?.kind !== 1) throw new Error("expected case 1");
            if (choice.entry.criterion !== expected.criterion) throw new Error("wrong promise");
            if (choice.mutant !== want) throw new Error("wrong mutant");
            if (choice.moreUnguarded !== unguarded.length - 1) throw new Error("wrong count");
            return;
          }
          const last = timeline[timeline.length - 1];
          const killedGuarded = (id: string) =>
            mutants.some(
              (m) =>
                m.id === id &&
                m.state === "killed" &&
                coverage.some((e) => e.status === "guarded" && e.criterion === m.requirement),
            );
          const case2 =
            unguarded.length === 0 &&
            timeline.length >= 2 &&
            (last?.newlyKilledIds.some(killedGuarded) ?? false);
          if (case2 !== (choice?.kind === 2)) throw new Error("case 2 mismatch");
          if (!case2 && choice !== undefined) throw new Error("expected no card");
          if (choice !== undefined && !killedGuarded(choice.mutant.id)) {
            throw new Error("case 2 mutant is not a newly killed bug of a guarded promise");
          }
        },
      ),
    );
  });
});
