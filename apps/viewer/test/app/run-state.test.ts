import { describe, expect, it } from "vitest";
import { nextRunState, type RunState } from "../../src/app/run-state.js";
import type { RunModel } from "../../src/loader/run-model.js";
import type { LoadError, Result } from "../../src/loader/types.js";
import { fixtureRun } from "../screens/verdict-harness.js";

const run = fixtureRun(true);
const other = fixtureRun(false);
const ok = (value: RunModel): Result<RunModel, LoadError> => ({ ok: true, value });
const failed: Result<RunModel, LoadError> = {
  ok: false,
  error: { fileName: "bad.json", message: "invalid JSON" },
};
const empty: RunState = { run: undefined, origin: undefined };

describe("run state", () => {
  it("21.1 a successful demo load sets the Run and the origin", () => {
    const next = nextRunState(empty, { kind: "demo-load", result: ok(run), origin: "after" });
    expect(next.run).toBe(run);
    expect(next.origin).toBe("after");
  });

  it("21.1 a successful file load sets the Run and clears the origin", () => {
    const before: RunState = { run, origin: "before" };
    const next = nextRunState(before, { kind: "file-load", result: ok(other) });
    expect(next.run).toBe(other);
    expect(next.origin).toBeUndefined();
  });

  it("21.1 a failed load of either kind returns the same state object", () => {
    const state: RunState = { run, origin: "before" };
    expect(nextRunState(state, { kind: "file-load", result: failed })).toBe(state);
    expect(nextRunState(state, { kind: "demo-load", result: failed, origin: "after" })).toBe(state);
  });

  it("21.8 the origin equals the route name for before and after", () => {
    for (const origin of ["before", "after"] as const) {
      const next = nextRunState(empty, { kind: "demo-load", result: ok(run), origin });
      expect(next.origin).toBe(origin);
    }
  });
});
