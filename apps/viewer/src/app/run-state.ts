import type { RunModel } from "../loader/run-model.js";
import type { LoadError, Result } from "../loader/types.js";

/** Which demo run is open. Absent when the Run came from files (Requirement 21.1). */
export type RunOrigin = "before" | "after";

export type RunState = { run: RunModel | undefined; origin: RunOrigin | undefined };

export type RunEvent =
  | { kind: "file-load"; result: Result<RunModel, LoadError> }
  | { kind: "demo-load"; result: Result<RunModel, LoadError>; origin: RunOrigin };

/** A failed load returns the same state object, so the Run and the origin are kept (21.1). */
export function nextRunState(state: RunState, event: RunEvent): RunState {
  if (!event.result.ok) return state;
  if (event.kind === "file-load") return { run: event.result.value, origin: undefined };
  return { run: event.result.value, origin: event.origin };
}
