import type { ScreenId } from "./ScreenFrame.js";

export type StartScreenTransitionInput = {
  /** Undefined on the first draw. */
  from: ScreenId | undefined;
  to: ScreenId;
  update: () => void;
  doc: { startViewTransition?: unknown };
  reduced: boolean;
  /** True only when the change came from a link activation (50.11). */
  animate: boolean;
  /** Told of the transition `document.startViewTransition` returned, so a click can skip it (50.12). */
  onStart?: (transition: RunningTransition) => void;
  /**
   * 50.13: the browser keeps the old screen until this settles. With it, the change animates
   * even when `from` and `to` are the same screen, because the Run changes.
   */
  waitFor?: PromiseLike<unknown>;
};

/** 50.13: the longest time a change into a demo address waits for its Run. */
export const DEMO_WAIT_MS = 1500;

/** The parts of a running view transition that 50.12 uses. */
export type RunningTransition = {
  skipTransition?: unknown;
  ready?: unknown;
  finished?: unknown;
};

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { then?: unknown }).then === "function";

/** Skips a running transition. Never throws. */
export const skipRunning = (transition: RunningTransition): void => {
  try {
    const skip = transition.skipTransition;
    if (typeof skip === "function") skip.call(transition);
  } catch {
    // A transition that cannot be skipped ends on its own.
  }
};

/** True for a press of the main button with no modifier key, the only press 50.12 acts on. */
export const isPlainPress = (event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * 50.12: a click whose press came during a Screen transition. When the click did not land on a
 * link, waits for the held transition to end and activates the Viewer link under the click's
 * point, if there is one. Never throws.
 */
export const followAfterChange = (input: {
  event: { target: unknown; clientX: number; clientY: number };
  held: RunningTransition;
  elementFromPoint: (x: number, y: number) => unknown;
}): void => {
  const { event, held, elementFromPoint } = input;
  const target = event.target as { closest?: unknown } | null;
  if (target !== null && typeof target.closest === "function") {
    if ((target as Element).closest("a") !== null) return;
  }
  const { clientX, clientY } = event;
  const follow = (): void => {
    try {
      const element = elementFromPoint(clientX, clientY) as { closest?: unknown } | null;
      if (element === null || typeof element?.closest !== "function") return;
      const link = (element as Element).closest("a");
      const href = link?.getAttribute("href");
      if (link !== null && typeof href === "string" && href.startsWith("#/")) {
        (link as HTMLElement).click();
      }
    } catch {
      // A click that cannot be followed is left as it was.
    }
  };
  if (isThenable(held.finished)) held.finished.then(follow, follow);
  else follow();
};

/** The hash route a click activates, or undefined when it is not a plain activation of a Viewer link. */
export const linkHashOfClick = (event: {
  target: unknown;
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): string | undefined => {
  if (event.defaultPrevented || event.button !== 0) return undefined;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  const target = event.target as { closest?: unknown } | null;
  if (target === null || typeof target.closest !== "function") return undefined;
  const link = (target as Element).closest("a");
  const href = link?.getAttribute("href");
  return typeof href === "string" && href.startsWith("#/") ? href : undefined;
};

const quiet = (value: unknown): void => {
  if (typeof value === "object" && value !== null && "catch" in value) {
    const thenable = value as { catch: unknown };
    if (typeof thenable.catch === "function") thenable.catch(() => undefined);
  }
};

/** Calls `update` exactly once in every branch. Never throws. */
export const startScreenTransition = (input: StartScreenTransitionInput): void => {
  const { from, to, update, doc, reduced, animate, waitFor } = input;
  let ran = false;
  const run = (): void => {
    if (ran) return;
    ran = true;
    update();
  };
  const start = (doc as { startViewTransition?: unknown }).startViewTransition;
  const sameScreen = from === to && waitFor === undefined;
  if (!animate || from === undefined || sameScreen || reduced || typeof start !== "function") {
    run();
    return;
  }
  try {
    const callback =
      waitFor === undefined
        ? run
        : (): PromiseLike<unknown> => {
            run();
            return waitFor;
          };
    const transition: unknown = start.call(doc, callback);
    const parts =
      typeof transition === "object" && transition !== null
        ? (transition as Record<string, unknown>)
        : {};
    quiet(parts.ready);
    quiet(parts.finished);
    quiet(parts.updateCallbackDone);
    try {
      input.onStart?.(parts);
    } catch {
      // The caller's bookkeeping never stops the change.
    }
    // A browser runs the callback before `finished` settles, so this is a no-op there.
    // It only acts when a transition ends without ever running the callback.
    const settled = parts.finished ?? parts.updateCallbackDone;
    if (
      typeof settled === "object" &&
      settled !== null &&
      typeof (settled as { then?: unknown }).then === "function"
    ) {
      (settled as PromiseLike<unknown>).then(run, run);
    } else {
      setTimeout(run, 0);
    }
  } catch {
    run();
  }
};
