import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHashRoute } from "../../src/app/run-context.js";
import { DEMO_WAIT_MS, startScreenTransition } from "../../src/app/screen-transition.js";

type Doc = { startViewTransition?: unknown };
type Callback = () => unknown;

beforeEach(async () => {
  // jsdom reports a hash change after a tick: let the one of the previous test pass first.
  await new Promise((resolve) => setTimeout(resolve, 0));
  (window as unknown as { matchMedia: unknown }).matchMedia = () => ({ matches: false });
});

afterEach(() => {
  cleanup();
  delete (document as Doc).startViewTransition;
  document.body.innerHTML = "";
  window.location.hash = "";
  document.title = "";
});

function stubTransition(): Callback[] {
  const pending: Callback[] = [];
  (document as Doc).startViewTransition = (callback: Callback) => {
    pending.push(callback);
    return {};
  };
  return pending;
}

function addLink(href: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.setAttribute("href", href);
  document.body.append(link);
  return link;
}

const go = (hash: string) => {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};

/** Resolves to "settled" or "pending" after `ms`. */
const stateAfter = (promise: PromiseLike<unknown>, ms: number) =>
  Promise.race([
    Promise.resolve(promise).then(() => "settled"),
    new Promise((resolve) => setTimeout(() => resolve("pending"), ms)),
  ]);

describe("50.13 a link to a demo address waits for its Run", () => {
  it("50.13 startScreenTransition with waitFor animates a change inside the same screen and hands the browser a callback that returns waitFor", () => {
    const callbacks: Callback[] = [];
    const doc = {
      startViewTransition: (callback: Callback) => {
        callbacks.push(callback);
        return {};
      },
    };
    const update = vi.fn();
    const waitFor = new Promise(() => undefined);
    startScreenTransition({
      from: "verdict",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: true,
      waitFor,
    });
    expect(callbacks).toHaveLength(1);
    expect(callbacks[0]?.()).toBe(waitFor);
    expect(update).toHaveBeenCalledTimes(1);

    const same = vi.fn();
    startScreenTransition({
      from: "verdict",
      to: "verdict",
      update: same,
      doc,
      reduced: false,
      animate: true,
    });
    expect(callbacks).toHaveLength(1);
    expect(same).toHaveBeenCalledTimes(1);
  });

  it("50.13 under reduced motion a change with waitFor is still made at once", () => {
    const start = vi.fn();
    const update = vi.fn();
    startScreenTransition({
      from: "verdict",
      to: "verdict",
      update,
      doc: { startViewTransition: start },
      reduced: true,
      animate: true,
      waitFor: Promise.resolve(),
    });
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.13 from the Verdict, a link to #/demo/after starts one transition that waits until #/verdict has been drawn", async () => {
    window.location.hash = "#/verdict";
    const pending = stubTransition();
    const link = addLink("#/demo/after");
    const { result } = renderHook(() => useHashRoute());
    act(() => {
      link.click();
      go("#/demo/after");
    });
    expect(pending).toHaveLength(1);
    let wait: unknown;
    act(() => {
      wait = pending[0]?.();
    });
    expect(result.current).toEqual({ kind: "demo", which: "after" });
    expect(await stateAfter(wait as PromiseLike<unknown>, 50)).toBe("pending");
    act(() => {
      go("#/verdict");
    });
    expect(pending).toHaveLength(1);
    expect(result.current).toEqual({ kind: "verdict" });
    expect(await stateAfter(wait as PromiseLike<unknown>, 50)).toBe("settled");
  });

  it("50.13 from the Landing, a link to #/demo/before starts a transition too", () => {
    window.location.hash = "";
    const pending = stubTransition();
    const link = addLink("#/demo/before");
    renderHook(() => useHashRoute());
    act(() => {
      link.click();
      go("#/demo/before");
    });
    expect(pending).toHaveLength(1);
  });

  it("50.13 a script that sets a demo address starts no transition", () => {
    window.location.hash = "#/verdict";
    const pending = stubTransition();
    const { result } = renderHook(() => useHashRoute());
    act(() => {
      go("#/demo/before");
    });
    expect(pending).toHaveLength(0);
    expect(result.current).toEqual({ kind: "demo", which: "before" });
  });

  it("50.13 a Run that does not arrive ends the wait after DEMO_WAIT_MS", async () => {
    window.location.hash = "#/verdict";
    const pending = stubTransition();
    const link = addLink("#/demo/before");
    renderHook(() => useHashRoute());
    act(() => {
      link.click();
      go("#/demo/before");
    });
    let wait: unknown;
    act(() => {
      wait = pending[0]?.();
    });
    expect(await stateAfter(wait as PromiseLike<unknown>, DEMO_WAIT_MS - 300)).toBe("pending");
    expect(await stateAfter(wait as PromiseLike<unknown>, 600)).toBe("settled");
  });
});
