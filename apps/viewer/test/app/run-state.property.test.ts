// Feature: bestiary-story, Property 22: The origin follows the last successful load
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { nextRunState, type RunEvent, type RunState } from "../../src/app/run-state.js";
import type { RunModel } from "../../src/loader/run-model.js";
import type { LoadError, Result } from "../../src/loader/types.js";
import { fixtureRun } from "../screens/verdict-harness.js";

const runs: RunModel[] = [fixtureRun(true), fixtureRun(false), fixtureRun(true)];
const failure: Result<RunModel, LoadError> = {
  ok: false,
  error: { fileName: "bad.json", message: "invalid JSON" },
};

const eventArb: fc.Arbitrary<RunEvent> = fc.oneof(
  fc.record({
    kind: fc.constant("demo-load" as const),
    result: fc
      .nat(2)
      .map((i): Result<RunModel, LoadError> => ({ ok: true, value: runs[i] as RunModel })),
    origin: fc.constantFrom("before" as const, "after" as const),
  }),
  fc.record({
    kind: fc.constant("file-load" as const),
    result: fc
      .nat(2)
      .map((i): Result<RunModel, LoadError> => ({ ok: true, value: runs[i] as RunModel })),
  }),
  fc.record({ kind: fc.constant("file-load" as const), result: fc.constant(failure) }),
  fc.record({
    kind: fc.constant("demo-load" as const),
    result: fc.constant(failure),
    origin: fc.constantFrom("before" as const, "after" as const),
  }),
);

describe("run state properties", () => {
  it("21.1 21.2 21.8 the state follows the last successful load and a failure changes nothing", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 12 }), (events) => {
        let state: RunState = { run: undefined, origin: undefined };
        for (const event of events) {
          const next = nextRunState(state, event);
          if (!event.result.ok) {
            expect(next).toBe(state);
          } else {
            expect(next.run).toBe(event.result.value);
            expect(next.origin).toBe(event.kind === "demo-load" ? event.origin : undefined);
          }
          state = next;
        }
      }),
    );
  });
});
