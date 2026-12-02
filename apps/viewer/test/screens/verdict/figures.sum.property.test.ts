// Feature: bestiary-story, Property 16: Figures add up
import fc from "fast-check";
import { describe, it } from "vitest";
import { buildFigures } from "../../../src/screens/verdict/figures.js";
import { type MutantOptions, mutantsOf, runModel } from "./model-fixtures.js";

const mutantArb: fc.Arbitrary<MutantOptions> = fc.record({
  requirement: fc.constantFrom(undefined, "1.1", "2.3"),
  state: fc.constantFrom("survivor", "killed", "in-the-dark", "ghost", "not-counted"),
  killClass: fc.constantFrom(undefined, "both", "properties-only", "examples-only", "unattributed"),
});

const coverageArb = fc.record({
  status: fc.constantFrom("guarded", "unguarded", "unattacked", "skipped", "other"),
});

const sum = (values: { text: string }[]): number =>
  values.reduce((total, v) => total + Number(v.text), 0);

describe("Property 16: Figures add up", () => {
  it("16 the killed parts add up to K, Promises to the coverage length, and caught plus got through to T", () => {
    // **Validates: Requirements 14.9, 14.11**
    fc.assert(
      fc.property(
        fc.array(mutantArb, { maxLength: 60 }),
        fc.array(coverageArb, { maxLength: 20 }),
        (list, cov) => {
          const model = runModel({
            mutants: mutantsOf(list),
            coverage: cov.map((c, i) => ({ criterion: `${i + 1}.1`, status: c.status })),
          });
          const entries = buildFigures(model);
          const find = (id: string) => entries.find((e) => e.id === id);

          const k = list.filter((m) => m.state === "killed").length;
          const killed = find("killed");
          if (k === 0 ? killed !== undefined : killed === undefined || sum(killed.values) !== k) {
            return false;
          }

          const promises = find("promises");
          if (cov.length === 0 ? promises !== undefined : promises === undefined) return false;
          if (promises !== undefined && sum(promises.values) !== cov.length) return false;

          const t = list.filter(
            (m) =>
              m.requirement !== undefined &&
              (m.state === "killed" || m.state === "survivor" || m.state === "in-the-dark"),
          ).length;
          const planted = find("planted");
          if (t === 0) return planted === undefined;
          const [caught, gotThrough] = planted?.values ?? [];
          return (
            caught !== undefined && gotThrough !== undefined && sum([caught, gotThrough]) === t
          );
        },
      ),
    );
  });
});
