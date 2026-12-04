import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreaturePlate } from "../../../src/screens/landing/CreaturePlate.js";
import { Replay } from "../../../src/screens/landing/Replay.js";
import type { Step } from "../../../src/screens/landing-text.js";
import { replayRuns } from "./replay-fixtures.js";

const MUTANT = {
  file: "src/cart.ts",
  location: { start: { line: 12 } },
  original: "Math.max(0, Math.min(raw, subtotal))",
  replacement: "Math.min(raw, subtotal)",
  requirement: "7.4",
};

const plate = (step: Step) => (
  <CreaturePlate
    step={step}
    species="Oathbreaker"
    seed="oath-7.4-x"
    mutant={MUTANT}
    criterionId="7.4"
  />
);

/** The eyes of the drawing of the Step shown, never those of the Outgoing drawing. */
const CURRENT_EYES = '.replay__plate-inner > .creature [data-kind="eye"]';
const OUTGOING_EYES = '.replay__plate-outgoing [data-kind="eye"]';

const transforms = (eyes: Iterable<Element>) =>
  Array.from(eyes).map((eye) => eye.getAttribute("transform"));

/** jsdom gives every box the origin, so the centre of the drawing is at 0, 0. */
const move = (clientX: number, clientY: number) => {
  window.dispatchEvent(new MouseEvent("pointermove", { clientX, clientY }));
};

/** The listeners that a spy on `addEventListener` or `removeEventListener` saw for `pointermove`. */
const pointerListeners = (spy: { mock: { calls: readonly (readonly unknown[])[] } }) =>
  spy.mock.calls.filter(([type]) => type === "pointermove").map(([, listener]) => listener);

const reduceMotion = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
    onchange: null,
  }));

beforeEach(() => {
  // jsdom loads no style sheet: give the root the duration that motion.css gives it.
  document.documentElement.style.setProperty("--motion-step", "540ms");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty("--motion-step");
});

describe("CreaturePlate eyes that follow the pointer", () => {
  it("landing-eyes 1.1 on the Step Unnoticed a pointer move turns the lit eyes toward the pointer", () => {
    const { container } = render(plate("unnoticed"));
    const eyes = container.querySelectorAll('circle[data-kind="eye"]');
    expect(eyes.length).toBeGreaterThan(0);
    expect(transforms(eyes).every((t) => t === null)).toBe(true);

    move(100, 0);
    expect(transforms(eyes).every((t) => t === "translate(3 0)")).toBe(true);
    move(-100, 0);
    expect(transforms(eyes).every((t) => t === "translate(-3 0)")).toBe(true);
    move(0, 100);
    expect(transforms(eyes).every((t) => t === "translate(0 3)")).toBe(true);
  });

  it("landing-eyes 1.1 the eyes turn from the centre of the drawing of the Step shown", () => {
    const { container } = render(plate("unnoticed"));
    const svg = container.querySelector(".replay__plate-inner > .creature svg");
    if (svg === null) throw new Error("no drawing on the plate");
    svg.getBoundingClientRect = () => ({ left: 200, top: 100, width: 320, height: 320 }) as DOMRect;
    const eyes = container.querySelectorAll('circle[data-kind="eye"]');

    // The centre is at 360, 260: a pointer at 300, 260 is to its left, at 420, 260 to its right.
    move(300, 260);
    expect(transforms(eyes).every((t) => t === "translate(-3 0)")).toBe(true);
    move(420, 260);
    expect(transforms(eyes).every((t) => t === "translate(3 0)")).toBe(true);
  });

  it("landing-eyes 1.3 during the Wake only the incoming drawing tracks, never the Outgoing lids", () => {
    const { container, rerender } = render(plate("broken"));
    rerender(plate("unnoticed"));
    expect(container.querySelectorAll(".replay__plate svg")).toHaveLength(2);
    const outgoing = container.querySelectorAll(OUTGOING_EYES);
    expect(outgoing.length).toBeGreaterThan(0);

    move(100, 0);

    const current = container.querySelectorAll(CURRENT_EYES);
    expect(current.length).toBeGreaterThan(0);
    expect(transforms(current).every((t) => t === "translate(3 0)")).toBe(true);
    expect(transforms(outgoing).every((t) => t === null)).toBe(true);
  });

  it("landing-eyes 1.4 on the Step Broken no listener is added and a pointer move changes nothing", () => {
    const add = vi.spyOn(window, "addEventListener");
    const { container } = render(plate("broken"));
    expect(container.querySelectorAll('path[data-kind="eye"]').length).toBeGreaterThan(0);
    const html = container.innerHTML;

    move(100, 0);

    expect(pointerListeners(add)).toHaveLength(0);
    expect(container.innerHTML).toBe(html);
  });

  it("landing-eyes 1.4 on the Step Caught no listener is added and a pointer move changes nothing", () => {
    const add = vi.spyOn(window, "addEventListener");
    const { container } = render(plate("caught"));
    expect(container.querySelectorAll('[data-kind="eye"]')).toHaveLength(0);
    const html = container.innerHTML;

    move(100, 0);

    expect(pointerListeners(add)).toHaveLength(0);
    expect(container.innerHTML).toBe(html);
  });

  for (const next of ["broken", "caught"] as const) {
    it(`landing-eyes 1.5 leaving Unnoticed for ${next} removes the listener and the transforms`, () => {
      const add = vi.spyOn(window, "addEventListener");
      const remove = vi.spyOn(window, "removeEventListener");
      const { container, rerender } = render(plate("unnoticed"));
      const [listener] = pointerListeners(add);
      expect(listener).toBeDefined();
      move(100, 0);
      const tracked = Array.from(container.querySelectorAll(CURRENT_EYES));
      expect(transforms(tracked).every((t) => t === "translate(3 0)")).toBe(true);

      rerender(plate(next));

      expect(pointerListeners(remove)).toContain(listener);
      expect(transforms(tracked).every((t) => t === null)).toBe(true);
      move(-100, 0);
      expect(
        transforms(container.querySelectorAll("[data-kind='eye']")).every((t) => t === null),
      ).toBe(true);
      expect(pointerListeners(add)).toHaveLength(1);
    });
  }

  it("landing-eyes 1.5 unmounting the plate removes the listener and the transforms", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const { container, unmount } = render(plate("unnoticed"));
    const [listener] = pointerListeners(add);
    move(100, 0);
    const tracked = Array.from(container.querySelectorAll(CURRENT_EYES));
    expect(tracked.length).toBeGreaterThan(0);

    unmount();

    expect(pointerListeners(remove)).toContain(listener);
    expect(transforms(tracked).every((t) => t === null)).toBe(true);
    move(100, 0);
    expect(transforms(tracked).every((t) => t === null)).toBe(true);
  });

  it("landing-eyes 1.5 coming back to Unnoticed tracks the new drawing", () => {
    const { container, rerender } = render(plate("unnoticed"));
    rerender(plate("caught"));
    rerender(plate("unnoticed"));
    move(-100, 0);
    const back = container.querySelectorAll(CURRENT_EYES);
    expect(back.length).toBeGreaterThan(0);
    expect(transforms(back).every((t) => t === "translate(-3 0)")).toBe(true);
  });

  it("landing-eyes 1.6 with reduced motion no listener is added on any Step and the eyes stay still", () => {
    reduceMotion();
    const add = vi.spyOn(window, "addEventListener");
    const { container, rerender } = render(plate("unnoticed"));
    move(100, 0);
    expect(container.querySelectorAll('circle[data-kind="eye"]').length).toBeGreaterThan(0);
    expect(
      transforms(container.querySelectorAll("[data-kind='eye']")).every((t) => t === null),
    ).toBe(true);

    rerender(plate("broken"));
    rerender(plate("unnoticed"));
    move(100, 0);
    expect(
      transforms(container.querySelectorAll("[data-kind='eye']")).every((t) => t === null),
    ).toBe(true);
    expect(pointerListeners(add)).toHaveLength(0);
  });

  it("landing-eyes 1.7 a pointer move changes only the transform attribute of the eyes", () => {
    const { container } = render(plate("unnoticed"));
    const before = container.innerHTML;

    move(100, 0);

    expect(container.innerHTML).not.toBe(before);
    expect(container.querySelectorAll(".replay__plate svg")).toHaveLength(1);
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
    const withTransform = Array.from(container.querySelectorAll("[transform]"));
    expect(withTransform.every((el) => el.getAttribute("data-kind") === "eye")).toBe(true);
    const clone = container.cloneNode(true) as HTMLElement;
    for (const eye of clone.querySelectorAll("[transform]")) eye.removeAttribute("transform");
    expect(clone.innerHTML).toBe(before);
  });

  it("landing-eyes 1.1 and 1.4 through the Replay toggles only the Step Unnoticed tracks", async () => {
    const runs = replayRuns();
    const { container } = render(
      <Replay before={runs.before} after={runs.after} star={runs.star} numbers={runs.numbers} />,
    );
    const user = userEvent.setup();
    const eyes = () => container.querySelectorAll('.replay__plate [data-kind="eye"]');

    move(100, 0);
    expect(eyes().length).toBeGreaterThan(0);
    expect(transforms(eyes()).every((t) => t === "translate(3 0)")).toBe(true);

    await user.click(screen.getByRole("button", { name: "1 · Broken" }));
    move(100, 0);
    expect(eyes().length).toBeGreaterThan(0);
    expect(transforms(eyes()).every((t) => t === null)).toBe(true);

    await user.click(screen.getByRole("button", { name: "3 · Caught" }));
    move(100, 0);
    expect(eyes()).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "2 · Unnoticed" }));
    move(-100, 0);
    expect(eyes().length).toBeGreaterThan(0);
    expect(transforms(eyes()).every((t) => t === "translate(-3 0)")).toBe(true);
  });
});
