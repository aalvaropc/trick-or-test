import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreaturePlate } from "../../../src/screens/landing/CreaturePlate.js";
import type { Step } from "../../../src/screens/landing-text.js";

const control = vi.hoisted(() => ({ ms: 540 }));

// The duration comes from a style sheet, which jsdom does not load: stub the adapter only.
vi.mock("../../../src/app/motion-tokens.js", () => ({ readMotionMs: () => control.ms }));

beforeEach(() => {
  vi.useFakeTimers();
  control.ms = 540;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const plate = (step: Step) => (
  <CreaturePlate
    step={step}
    species="Oathbreaker"
    seed="oath-7.4-floor"
    mutant={{}}
    criterionId="7.4"
  />
);

const svgs = (root: ParentNode) => Array.from(root.querySelectorAll("svg"));
const erasing = (root: ParentNode) => root.querySelectorAll(".creature--erasing").length;
const hiddenSvgs = (root: ParentNode) =>
  svgs(root).filter((s) => s.closest('[aria-hidden="true"]'));

describe("CreaturePlate Step motion", () => {
  it("52.5 a forward change holds two svg, the Outgoing one aria-hidden, until the timer ends", () => {
    const { container, rerender } = render(plate("broken"));
    rerender(plate("unnoticed"));
    expect(svgs(container)).toHaveLength(2);
    expect(hiddenSvgs(container)).toHaveLength(1);
    expect(container.querySelector(".creature--wake-in svg")).not.toBeNull();
    expect(container.querySelector('[aria-hidden="true"] .creature--wake-out svg')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(539);
    });
    expect(svgs(container)).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(svgs(container)).toHaveLength(1);
    expect(hiddenSvgs(container)).toHaveLength(0);
  });

  it("52.5 the Decay marks the Outgoing living drawing decay-out and the Incoming one decay-in", () => {
    const { container, rerender } = render(plate("unnoticed"));
    rerender(plate("caught"));
    expect(container.querySelector('[aria-hidden="true"] .creature--decay-out svg')).not.toBeNull();
    expect(container.querySelector(".creature--decay-in svg")).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(540);
    });
    expect(svgs(container)).toHaveLength(1);
  });

  it("52.8 a second change drops the first Outgoing drawing at once", () => {
    const { container, rerender } = render(plate("broken"));
    rerender(plate("unnoticed"));
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(plate("caught"));
    expect(svgs(container)).toHaveLength(2);
    expect(container.querySelectorAll(".creature--wake-out")).toHaveLength(0);
    expect(container.querySelectorAll(".creature--decay-out")).toHaveLength(1);
    // The first timer would end at 540 ms; it must not cut the second motion short.
    act(() => {
      vi.advanceTimersByTime(339);
    });
    expect(svgs(container)).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(201);
    });
    expect(svgs(container)).toHaveLength(1);
  });

  it("52.8 a change that is not forward during a motion leaves one svg at once", () => {
    const { container, rerender } = render(plate("broken"));
    rerender(plate("unnoticed"));
    expect(svgs(container)).toHaveLength(2);
    rerender(plate("broken"));
    expect(svgs(container)).toHaveLength(1);
  });

  it("52.8 the timer never fires after unmount", () => {
    const { rerender, unmount } = render(plate("broken"));
    rerender(plate("unnoticed"));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("52.9 a duration of 0 gives one svg at once on a forward change", () => {
    control.ms = 0;
    const { container, rerender } = render(plate("broken"));
    rerender(plate("unnoticed"));
    expect(svgs(container)).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(container.querySelector('[class*="creature--wake"]')).toBeNull();
    rerender(plate("caught"));
    expect(svgs(container)).toHaveLength(1);
    expect(container.querySelector('[class*="creature--decay"]')).toBeNull();
  });

  it("52.4 a backward change gives one svg at once and no erase animation", () => {
    const { container, rerender } = render(plate("caught"));
    rerender(plate("unnoticed"));
    expect(svgs(container)).toHaveLength(1);
    rerender(plate("broken"));
    expect(svgs(container)).toHaveLength(1);
    expect(erasing(container)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("52.4 a jump from Broken to Caught gives one svg at once and no erase animation", () => {
    const { container, rerender } = render(plate("broken"));
    rerender(plate("caught"));
    expect(svgs(container)).toHaveLength(1);
    expect(erasing(container)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("52.4 a remount gives one svg at once and no motion class", () => {
    const first = render(plate("unnoticed"));
    first.unmount();
    const second = render(plate("caught"));
    expect(svgs(second.container)).toHaveLength(1);
    expect(second.container.querySelector('[class*="creature--decay"]')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("52.5 a forward change starts no erase animation", () => {
    const { container, rerender } = render(plate("unnoticed"));
    rerender(plate("caught"));
    expect(erasing(container)).toBe(0);
  });
});
