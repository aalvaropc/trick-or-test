import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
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

afterEach(cleanup);

describe("CreaturePlate", () => {
  it("3.1 one svg at the specimenPlate size on every Step", () => {
    for (const step of STEPS) {
      const { container, unmount } = render(plate(step));
      const svgs = container.querySelectorAll("svg");
      expect(svgs).toHaveLength(1);
      expect(svgs[0]?.getAttribute("width")).toBe("320");
      unmount();
    }
    expect(CREATURE_SIZES.specimenPlate).toBe(320);
  });

  it("3.1 Broken draws a survivor with closed eyes, Unnoticed a survivor with lit eyes, Caught a killed creature", () => {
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
    const { container, rerender } = render(plate("unnoticed"));
    const before = container.querySelector(".creature");
    rerender(plate("caught"));
    const after = container.querySelector(".creature");
    expect(after).not.toBeNull();
    expect(after).not.toBe(before);
    expect(before?.isConnected).toBe(false);
    expect(container.querySelector(".creature--erasing")).toBeNull();
  });
});
