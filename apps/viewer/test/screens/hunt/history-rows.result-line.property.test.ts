// Feature: bestiary-story, Property 35: The Result line reads only Killed, Timeout and Survived
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildResultLine } from "../../../src/screens/hunt/history-rows.js";

const count = fc.integer({ min: 0, max: 1000 });

describe("Property 35", () => {
  it("31.5 caught is Killed plus Timeout, gotThrough is Survived, the other statuses change nothing", () => {
    fc.assert(
      fc.property(
        fc.record({
          Killed: count,
          Survived: count,
          Timeout: count,
          Ghost: count,
          InvalidWitness: count,
          CompileError: count,
          NotApplicable: count,
        }),
        fc.record({
          Ghost: count,
          InvalidWitness: count,
          CompileError: count,
          NotApplicable: count,
        }),
        (counts, others) => {
          const view = buildResultLine(counts);
          expect(view).toEqual({
            caught: counts.Killed + counts.Timeout,
            gotThrough: counts.Survived,
          });
          expect(buildResultLine({ ...counts, ...others })).toEqual(view);
        },
      ),
    );
  });
});
