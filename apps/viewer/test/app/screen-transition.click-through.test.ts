import { afterEach, describe, expect, it, vi } from "vitest";
import {
  followAfterChange,
  isPlainPress,
  type RunningTransition,
  skipRunning,
  startScreenTransition,
} from "../../src/app/screen-transition.js";

afterEach(() => {
  document.body.innerHTML = "";
});

const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

/** A link of the Viewer in the document, with its `click` replaced by a spy. */
const link = (href: string) => {
  const a = document.createElement("a");
  a.setAttribute("href", href);
  const span = document.createElement("span");
  span.textContent = "after the hunt";
  a.append(span);
  document.body.append(a);
  const click = vi.fn();
  a.click = click;
  return { a, span, click };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("50.12 a click during a Screen transition", () => {
  it("50.12 only a press of the main button with no modifier key counts", () => {
    expect(isPlainPress(plain)).toBe(true);
    expect(isPlainPress({ ...plain, button: 1 })).toBe(false);
    expect(isPlainPress({ ...plain, button: 2 })).toBe(false);
    for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"] as const) {
      expect(isPlainPress({ ...plain, [key]: true }), key).toBe(false);
    }
  });

  it("50.12 skipRunning skips the running transition once and never throws", () => {
    const skipTransition = vi.fn();
    skipRunning({ skipTransition });
    expect(skipTransition).toHaveBeenCalledTimes(1);
    expect(() => skipRunning({})).not.toThrow();
    expect(() =>
      skipRunning({
        skipTransition: () => {
          throw new Error("boom");
        },
      }),
    ).not.toThrow();
  });

  it("50.12 a click on the root follows the Viewer link under its point once the transition has ended", async () => {
    const { span, click } = link("#/demo/before");
    let end: (value?: unknown) => void = () => undefined;
    const held: RunningTransition = {
      finished: new Promise((resolve) => {
        end = resolve;
      }),
    };
    const elementFromPoint = vi.fn(() => span);
    followAfterChange({
      event: { target: document.documentElement, clientX: 40, clientY: 30 },
      held,
      elementFromPoint,
    });
    await flush();
    expect(elementFromPoint).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
    end();
    await flush();
    expect(elementFromPoint).toHaveBeenCalledWith(40, 30);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("50.12 a transition whose finished promise rejects is still followed", async () => {
    const { span, click } = link("#/demo/after");
    const finished = Promise.reject(new Error("skipped"));
    finished.catch(() => undefined);
    followAfterChange({
      event: { target: document.documentElement, clientX: 1, clientY: 2 },
      held: { finished },
      elementFromPoint: () => span,
    });
    await flush();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("50.12 a transition with no finished promise is followed at once", () => {
    const { a, click } = link("#/verdict");
    followAfterChange({
      event: { target: document.documentElement, clientX: 1, clientY: 2 },
      held: {},
      elementFromPoint: () => a,
    });
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("50.12 a click that landed on a link is left to the browser", async () => {
    const { span, click } = link("#/demo/before");
    const elementFromPoint = vi.fn(() => span);
    followAfterChange({
      event: { target: span, clientX: 1, clientY: 2 },
      held: { finished: Promise.resolve() },
      elementFromPoint,
    });
    await flush();
    expect(elementFromPoint).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it("50.12 nothing is activated under the point when it is not a Viewer link", async () => {
    const outside = link("https://example.com/");
    const plainText = document.createElement("p");
    document.body.append(plainText);
    for (const element of [outside.a, plainText, null]) {
      followAfterChange({
        event: { target: document.documentElement, clientX: 1, clientY: 2 },
        held: { finished: Promise.resolve() },
        elementFromPoint: () => element,
      });
    }
    await flush();
    expect(outside.click).not.toHaveBeenCalled();
  });

  it("50.12 a hit test that throws is left as it was", async () => {
    expect(() =>
      followAfterChange({
        event: { target: document.documentElement, clientX: 1, clientY: 2 },
        held: {},
        elementFromPoint: () => {
          throw new Error("boom");
        },
      }),
    ).not.toThrow();
  });

  it("50.12 startScreenTransition hands the running transition to onStart", () => {
    const transition = {
      ready: Promise.resolve(),
      finished: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition: vi.fn(),
    };
    const doc = {
      startViewTransition: (callback: () => void) => {
        callback();
        return transition;
      },
    };
    const onStart = vi.fn();
    const update = vi.fn();
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: true,
      onStart,
    });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0]?.[0]).toBe(transition);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("50.12 onStart is not called when the change is made at once, and a throwing onStart does not stop the change", () => {
    const onStart = vi.fn();
    const update = vi.fn();
    const doc = { startViewTransition: (callback: () => void) => callback() };
    startScreenTransition({
      from: "landing",
      to: "verdict",
      update,
      doc,
      reduced: false,
      animate: false,
      onStart,
    });
    expect(onStart).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);

    const later = vi.fn();
    expect(() =>
      startScreenTransition({
        from: "landing",
        to: "verdict",
        update: later,
        doc: {
          startViewTransition: (callback: () => void) => {
            callback();
            return { finished: Promise.resolve() };
          },
        },
        reduced: false,
        animate: true,
        onStart: () => {
          throw new Error("boom");
        },
      }),
    ).not.toThrow();
    expect(later).toHaveBeenCalledTimes(1);
  });
});
