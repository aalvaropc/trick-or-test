import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIT_EYE_COLOR } from "../../../src/bestiary/creature.config.js";
import { CREATURE_SIZES } from "../../../src/bestiary/creature-sizes.js";
import { CreaturePlate } from "../../../src/screens/landing/CreaturePlate.js";
import type { Step } from "../../../src/screens/landing-text.js";

const STEPS: readonly Step[] = ["broken", "unnoticed", "caught"];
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

const svgs = (root: ParentNode) => Array.from(root.querySelectorAll("svg"));
const stepMotion = (root: ParentNode) =>
  root.querySelectorAll('[class*="creature--wake"], [class*="creature--decay"]').length;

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("--motion-step");
});

describe("CreaturePlate with motion", () => {
  it("3.1 one svg at the specimenPlate size on every Step", () => {
    for (const step of STEPS) {
      const { container, unmount } = render(plate(step));
      const found = container.querySelectorAll("svg");
      expect(found).toHaveLength(1);
      expect(found[0]?.getAttribute("width")).toBe("320");
      unmount();
    }
    expect(CREATURE_SIZES.specimenPlate).toBe(320);

    // After a change has ended one svg holds; while a change runs there are two.
    vi.useFakeTimers();
    const { container, rerender } = render(plate("broken"));
    expect(svgs(container)).toHaveLength(1);
    rerender(plate("unnoticed"));
    expect(svgs(container)).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(540);
    });
    expect(svgs(container)).toHaveLength(1);
    expect(svgs(container)[0]?.getAttribute("width")).toBe("320");
    rerender(plate("caught"));
    expect(svgs(container)).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(540);
    });
    expect(svgs(container)).toHaveLength(1);
    expect(svgs(container)[0]?.getAttribute("width")).toBe("320");
  });

  it("3.1 Broken draws a survivor with closed eyes, Unnoticed draws a survivor with lit eyes, Caught draws the skeleton", () => {
    const broken = render(plate("broken"));
    expect(broken.container.querySelectorAll("circle[data-kind='eye']")).toHaveLength(0);
    expect(broken.container.querySelectorAll("path[data-kind='eye']").length).toBeGreaterThan(0);
    expect(broken.container.querySelector("svg title")?.textContent).toContain("survivor");
    broken.unmount();
    const unnoticed = render(plate("unnoticed"));
    const lit = unnoticed.container.querySelectorAll("circle[data-kind='eye']");
    expect(lit.length).toBeGreaterThan(0);
    for (const eye of lit) expect(eye.getAttribute("fill")).toBe(LIT_EYE_COLOR);
    expect(unnoticed.container.querySelector("svg title")?.textContent).toContain("survivor");
    unnoticed.unmount();
    const caught = render(plate("caught"));
    expect(caught.container.querySelectorAll("[data-kind='eye']")).toHaveLength(0);
    expect(caught.container.querySelector("svg title")?.textContent).toContain("killed");
  });

  it("3.1 width and height are equal on all three Steps and equal the specimenPlate size", () => {
    for (const step of STEPS) {
      const { container, unmount } = render(plate(step));
      const svg = container.querySelector("svg");
      expect(svg?.getAttribute("width")).toBe("320");
      expect(svg?.getAttribute("height")).toBe("320");
      unmount();
    }
  });

  it("3.16 the caption under the plate is the same on all three Steps", () => {
    for (const step of STEPS) {
      const { container, unmount } = render(plate(step));
      expect(container.querySelector("figcaption")?.textContent).toBe(
        "Oathbreaker · planted for promise 7.4",
      );
      unmount();
    }
  });

  it("2.8 switching Step remounts the creature and starts no animation", () => {
    vi.useFakeTimers();
    const { container, rerender } = render(plate("unnoticed"));
    const before = container.querySelector(".creature");
    rerender(plate("caught"));
    const incoming = container.querySelector(".creature--decay-in");
    expect(incoming).not.toBeNull();
    expect(incoming).not.toBe(before);
    expect(before?.isConnected).toBe(false);
    expect(container.querySelectorAll(".creature--erasing")).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(540);
    });
    expect(container.querySelectorAll(".creature--erasing")).toHaveLength(0);
    expect(container.querySelectorAll("[class*='creature--decay']")).toHaveLength(0);

    // The two forward changes start the Step motion.
    const wake = render(plate("broken"));
    wake.rerender(plate("unnoticed"));
    expect(wake.container.querySelector(".creature--wake-in")).not.toBeNull();
    expect(wake.container.querySelector(".creature--wake-out")).not.toBeNull();
    expect(wake.container.querySelectorAll(".creature--erasing")).toHaveLength(0);
    wake.unmount();

    // A backward change starts none.
    const back = render(plate("caught"));
    back.rerender(plate("unnoticed"));
    expect(stepMotion(back.container)).toBe(0);
    expect(svgs(back.container)).toHaveLength(1);
    back.unmount();

    // A jump starts none.
    const jump = render(plate("broken"));
    jump.rerender(plate("caught"));
    expect(stepMotion(jump.container)).toBe(0);
    expect(svgs(jump.container)).toHaveLength(1);
    jump.unmount();

    // A remount starts none.
    const first = render(plate("unnoticed"));
    first.unmount();
    const second = render(plate("caught"));
    expect(stepMotion(second.container)).toBe(0);
    expect(svgs(second.container)).toHaveLength(1);
    second.unmount();

    // Reduced motion starts none on a forward change.
    reduceMotion();
    const reduced = render(plate("broken"));
    reduced.rerender(plate("unnoticed"));
    expect(stepMotion(reduced.container)).toBe(0);
    expect(svgs(reduced.container)).toHaveLength(1);
    reduced.rerender(plate("caught"));
    expect(stepMotion(reduced.container)).toBe(0);
    expect(svgs(reduced.container)).toHaveLength(1);
    expect(reduced.container.querySelectorAll(".creature--erasing")).toHaveLength(0);
  });
});
