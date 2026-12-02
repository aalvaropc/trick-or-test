import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import type { RunModel } from "../loader/run-model.js";
import type { LoadError, Result } from "../loader/types.js";
import type { Route } from "../router/routes.js";
import { nextRunState, type RunOrigin, type RunState } from "./run-state.js";
import { screenTitle } from "./ScreenFrame.js";
import { screenOfRoute } from "./screen-of-route.js";
import { linkHashOfClick, startScreenTransition } from "./screen-transition.js";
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

/**
 * `subscribeHash` with the screen change wrapped in a view transition (50.2). It keeps the
 * previous hash and, on each change, lets `startScreenTransition` run the page update once.
 * `onChange` reads the current hash when it runs, so piled-up changes end on the last route.
 */
function subscribeWithTransition(onChange: () => void): () => void {
  let previous = getHash();
  // 50.11: the href of a link the visitor activated, until the next hash change.
  let pendingLink: string | undefined;
  const onClick = (event: MouseEvent): void => {
    const href = linkHashOfClick(event);
    pendingLink = href !== undefined && href !== getHash() ? href : undefined;
  };
  document.addEventListener("click", onClick);
  const unsubscribe = subscribeHash(() => {
    const from = screenOfRoute(routeOfHash(previous));
    previous = getHash();
    const animate = pendingLink !== undefined && pendingLink === previous;
    pendingLink = undefined;
    const to = screenOfRoute(routeOfHash(previous));
    // 50.10: the title is right before the cross-fade starts. ScreenFrame sets it too.
    document.title = screenTitle(to);
    startScreenTransition({
      from,
      to,
      update: () => flushSync(onChange),
      doc: document,
      reduced:
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      animate,
    });
  });
  return () => {
    document.removeEventListener("click", onClick);
    unsubscribe();
  };
}

/** The current route, re-parsed from `location.hash` on every `hashchange`. */
export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribeWithTransition, getHash, getServerHash);
  return useMemo(() => routeOfHash(hash), [hash]);
}
