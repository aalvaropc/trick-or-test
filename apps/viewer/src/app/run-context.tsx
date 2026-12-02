import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { RunModel } from "../loader/run-model.js";
import type { LoadError, Result } from "../loader/types.js";
import type { Route } from "../router/routes.js";
import { nextRunState, type RunOrigin, type RunState } from "./run-state.js";
import { getHash, getServerHash, routeOfHash, subscribeHash } from "./use-hash-route.js";

export type RunContextValue = {
  run: RunModel | undefined;
  /** The demo run that is open, absent for a Run opened from files (21.1). */
  origin: RunOrigin | undefined;
  /** A file load. Sets the Run and clears the origin. A failed load changes nothing. */
  applyLoad: (result: Result<RunModel, LoadError>) => void;
  /** A demo load. Sets the Run and the origin. A failed load changes nothing. */
  applyDemoLoad: (result: Result<RunModel, LoadError>, origin: RunOrigin) => void;
};

const RunContext = createContext<RunContextValue | undefined>(undefined);

/** Holds the current Run in memory only. Nothing is written to any browser storage. */
export function RunProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RunState>({ run: undefined, origin: undefined });
  const applyLoad = useCallback((result: Result<RunModel, LoadError>) => {
    setState((previous) => nextRunState(previous, { kind: "file-load", result }));
  }, []);
  const applyDemoLoad = useCallback((result: Result<RunModel, LoadError>, origin: RunOrigin) => {
    setState((previous) => nextRunState(previous, { kind: "demo-load", result, origin }));
  }, []);
  const { run, origin } = state;
  const value = useMemo(
    () => ({ run, origin, applyLoad, applyDemoLoad }),
    [run, origin, applyLoad, applyDemoLoad],
  );
  return <RunContext.Provider value={value}>{children}</RunContext.Provider>;
}

export function useRun(): RunContextValue {
  const value = useContext(RunContext);
  if (value === undefined) throw new Error("useRun must be used inside a RunProvider");
  return value;
}

/** The current route, re-parsed from `location.hash` on every `hashchange`. */
export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);
  return useMemo(() => routeOfHash(hash), [hash]);
}
