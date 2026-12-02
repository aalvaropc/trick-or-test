import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const control = vi.hoisted(() => ({ blank: false }));

vi.mock("../../../src/bestiary/creature.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../src/bestiary/creature.js")>();
  return {
    ...actual,
    creature: (...args: Parameters<typeof actual.creature>) =>
      control.blank ? "" : actual.creature(...args),
  };
});

type Plate = typeof import("../../../src/screens/landing/CreaturePlate.js").CreaturePlate;
type Visit = typeof import("../../../src/screens/landing/visit.js");

let CreaturePlate: Plate;
let visit: Visit;

beforeEach(async () => {
  vi.resetModules();
  control.blank = false;
  CreaturePlate = (await import("../../../src/screens/landing/CreaturePlate.js")).CreaturePlate;
  visit = await import("../../../src/screens/landing/visit.js");
});

afterEach(() => {
  cleanup();
});

const plate = (step: "broken" | "unnoticed" | "caught") => (
  <CreaturePlate
    step={step}
    species="Oathbreaker"
    seed="oath-7.4-floor"
    mutant={{}}
    criterionId="7.4"
  />
);

const appearing = (root: ParentNode) => root.querySelectorAll(".creature--appear").length;

describe("CreaturePlate appearance", () => {
  it("51.1 the first draw of a Visit carries the class creature--appear", () => {
    const { container } = render(plate("unnoticed"));
    expect(appearing(container)).toBe(1);
    expect(container.querySelector(".creature")?.className).toBe("creature creature--appear");
  });

  it("51.2 a Step change leaves no creature--appear class", () => {
    const { container, rerender } = render(plate("broken"));
    expect(appearing(container)).toBe(1);
    rerender(plate("unnoticed"));
    expect(appearing(container)).toBe(0);
    rerender(plate("caught"));
    expect(appearing(container)).toBe(0);
  });

  it("51.2 a remount of the plate in the same Visit carries no creature--appear class", () => {
    const first = render(plate("unnoticed"));
    expect(appearing(first.container)).toBe(1);
    first.unmount();
    const second = render(plate("unnoticed"));
    expect(appearing(second.container)).toBe(0);
    expect(visit.creatureDrawnThisVisit()).toBe(true);
  });

  it("51.2 the StrictMode double render still adds the class once", () => {
    const { container } = render(<StrictMode>{plate("unnoticed")}</StrictMode>);
    expect(appearing(container)).toBe(1);
  });

  it("51.3 a plate that draws no creature has no class and leaves the flag false", () => {
    control.blank = true;
    const { container } = render(plate("unnoticed"));
    expect(container.querySelector("svg")).toBeNull();
    expect(appearing(container)).toBe(0);
    expect(visit.creatureDrawnThisVisit()).toBe(false);
  });

  it("51.2 a plate that draws a creature sets the flag", () => {
    expect(visit.creatureDrawnThisVisit()).toBe(false);
    render(plate("unnoticed"));
    expect(visit.creatureDrawnThisVisit()).toBe(true);
  });

  it("51.5 no element other than the creature carries a motion class", () => {
    const { container } = render(plate("unnoticed"));
    const motion = Array.from(container.querySelectorAll("*")).filter((el) =>
      /(^|\s)creature--(appear|wake|decay)/.test(el.getAttribute("class") ?? ""),
    );
    expect(motion).toHaveLength(1);
    expect(motion[0]?.classList.contains("creature")).toBe(true);
  });
});
