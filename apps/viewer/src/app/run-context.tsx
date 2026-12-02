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
import {
  DEMO_WAIT_MS,
  followAfterChange,
  isPlainPress,
  linkHashOfClick,
  type RunningTransition,
  skipRunning,
  startScreenTransition,
} from "./screen-transition.js";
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
  // 50.12: the transition that runs now, whether it has started to animate, and the one a press
  // held, until its click.
  let running: RunningTransition | undefined;
  let animating = false;
  let held: RunningTransition | undefined;
  const onPress = (event: PointerEvent): void => {
    held = undefined;
    if (running === undefined || !isPlainPress(event)) return;
    held = running;
    // A change that still waits for its Run (50.13) is not skipped: the Landing would show.
    if (animating) skipRunning(running);
  };
  const onClick = (event: MouseEvent): void => {
    const href = linkHashOfClick(event);
    pendingLink = href !== undefined && href !== getHash() ? href : undefined;
    const skipped = held;
    held = undefined;
    if (href === undefined && skipped !== undefined && !event.defaultPrevented) {
      followAfterChange({
        event,
        held: skipped,
        elementFromPoint: (x, y) => document.elementFromPoint(x, y),
      });
    }
  };
  document.addEventListener("pointerdown", onPress, true);
  document.addEventListener("click", onClick);
  // 50.13: the demo address a change waits on, and how to end that wait once the next route
  // has been drawn. A repeated event for the same address does not end it.
  let release: { hash: string; done: () => void } | undefined;
  const unsubscribe = subscribeHash(() => {
    const from = screenOfRoute(routeOfHash(previous));
    previous = getHash();
    const route = routeOfHash(previous);
    const animate = pendingLink !== undefined && pendingLink === previous;
    pendingLink = undefined;
    const shown = screenOfRoute(route);
    // 50.13: a link to a demo address changes into the Verdict of that Run, not the Landing.
    const waiting = animate && route.kind === "demo";
    const to = waiting ? "verdict" : shown;
    // 50.10: the title is right before the cross-fade starts. ScreenFrame sets it too.
    document.title = screenTitle(shown);
    const moved = release !== undefined && release.hash !== previous ? release : undefined;
    if (moved !== undefined) release = undefined;
    const waitHash = previous;
    const waitFor = waiting
      ? new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, DEMO_WAIT_MS);
          release = {
            hash: waitHash,
            done: () => {
              clearTimeout(timer);
              resolve();
            },
          };
        })
      : undefined;
    startScreenTransition({
      from,
      to,
      update: () => flushSync(onChange),
      doc: document,
      reduced:
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      animate,
      ...(waitFor === undefined ? {} : { waitFor }),
      onStart: (transition) => {
        running = transition;
        animating = false;
        const { ready } = transition;
        if (typeof (ready as { then?: unknown } | undefined)?.then === "function") {
          (ready as PromiseLike<unknown>).then(
            () => {
              if (running === transition) animating = true;
            },
            () => undefined,
          );
        } else {
          animating = true;
        }
        const end = (): void => {
          if (running === transition) running = undefined;
        };
        const { finished } = transition;
        if (typeof (finished as { then?: unknown } | undefined)?.then === "function") {
          (finished as PromiseLike<unknown>).then(end, end);
        }
      },
    });
    // The route that follows a demo address has been drawn: the waiting change may go on.
    moved?.done();
  });
  return () => {
    document.removeEventListener("pointerdown", onPress, true);
    document.removeEventListener("click", onClick);
    release?.done();
    unsubscribe();
  };
}

/** The current route, re-parsed from `location.hash` on every `hashchange`. */
export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribeWithTransition, getHash, getServerHash);
  return useMemo(() => routeOfHash(hash), [hash]);
}
