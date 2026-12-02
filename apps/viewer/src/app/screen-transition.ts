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
  const { from, to, update, doc, reduced, animate } = input;
  let ran = false;
  const run = (): void => {
    if (ran) return;
    ran = true;
    update();
  };
  const start = (doc as { startViewTransition?: unknown }).startViewTransition;
  if (!animate || from === undefined || from === to || reduced || typeof start !== "function") {
    run();
    return;
  }
  try {
    const transition: unknown = start.call(doc, run);
    const parts =
      typeof transition === "object" && transition !== null
        ? (transition as Record<string, unknown>)
        : {};
    quiet(parts.ready);
    quiet(parts.finished);
    quiet(parts.updateCallbackDone);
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
