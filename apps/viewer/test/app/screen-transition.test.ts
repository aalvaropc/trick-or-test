import { describe, expect, it, vi } from "vitest";
import { startScreenTransition } from "../../src/app/screen-transition.js";

type Behaviour = "runs" | "skips" | "throws" | "runs-then-throws";

function stubDoc(behaviour: Behaviour) {
  const calls: number[] = [];
  const doc = {
    startViewTransition: (callback: () => void) => {
      calls.push(1);
      if (behaviour === "runs" || behaviour === "runs-then-throws") callback();
      if (behaviour === "throws" || behaviour === "runs-then-throws") throw new Error("boom");
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
      };
    },
  };
  return { doc, calls };
}

describe("startScreenTransition", () => {
  it("50.2 a change between screens asks the document for a view transition", () => {
    const { doc, calls } = stubDoc("runs");
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: true,
    });
    expect(calls).toHaveLength(1);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.7 a stub that skips the callback still gets one update once it settles", async () => {
    const { doc, calls } = stubDoc("skips");
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: true,
    });
    expect(calls).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.7 a stub that throws before the callback gives one update", () => {
    const { doc } = stubDoc("throws");
    const update = vi.fn();
    expect(() =>
      startScreenTransition({
        from: "landing",
        to: "verdict",
        update,
        doc,
        reduced: false,
        animate: true,
      }),
    ).not.toThrow();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.7 a stub that runs the callback and then throws gives one update", () => {
    const { doc } = stubDoc("runs-then-throws");
    const update = vi.fn();
    expect(() =>
      startScreenTransition({
        from: "landing",
        to: "verdict",
        update,
        doc,
        reduced: false,
        animate: true,
      }),
    ).not.toThrow();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.7 a stub that runs the callback twice gives one update", () => {
    const update = vi.fn();
    const doc = {
      startViewTransition: (callback: () => void) => {
        callback();
        callback();
        return {};
      },
    };
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: true,
    });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.11 a change that did not come from a link starts no transition", () => {
    const { doc, calls } = stubDoc("runs");
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: false,
    });
    expect(calls).toHaveLength(0);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.4 with no startViewTransition the update runs at once", () => {
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc: {},
      reduced: false,
      animate: true,
    });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.4 reduced motion runs the update at once and starts no transition", () => {
    const { doc, calls } = stubDoc("runs");
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: true,
      animate: true,
    });
    expect(calls).toHaveLength(0);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.5 the first draw (no from) starts no transition", () => {
    const { doc, calls } = stubDoc("runs");
    const update = vi.fn();
    startScreenTransition({
      from: undefined,
      to: "landing",
      update,
      doc,
      reduced: false,
      animate: true,
    });
    expect(calls).toHaveLength(0);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.5 a change inside one screen group starts no transition", () => {
    const { doc, calls } = stubDoc("runs");
    const update = vi.fn();
    startScreenTransition({ from: "hunt", to: "hunt", update, doc, reduced: false, animate: true });
    expect(calls).toHaveLength(0);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.7 a rejected ready, finished and updateCallbackDone report nothing", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const doc = {
      startViewTransition: (callback: () => void) => {
        callback();
        return {
          ready: Promise.reject(new Error("skipped")),
          finished: Promise.reject(new Error("skipped")),
          updateCallbackDone: Promise.reject(new Error("skipped")),
        };
      },
    };
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update: () => {},
      doc,
      reduced: false,
      animate: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});
