import { afterEach, describe, expect, it, vi } from "vitest";
import { readMotionMs } from "../../src/app/motion-tokens.js";

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  vi.restoreAllMocks();
  window.matchMedia = originalMatchMedia;
  document.documentElement.removeAttribute("data-probe");
});

/** A document stand-in whose computed style gives `value` for any property. */
const withValue = (value: string, reduced = false): Document => {
  vi.spyOn(window, "getComputedStyle").mockReturnValue({
    getPropertyValue: () => value,
  } as unknown as CSSStyleDeclaration);
  window.matchMedia = (() => ({ matches: reduced })) as unknown as typeof window.matchMedia;
  return document;
};

describe("readMotionMs", () => {
  it("52.9 reads a value in ms", () => {
    expect(readMotionMs("--motion-step", withValue("540ms"))).toBe(540);
  });

  it("52.9 reads a value in s", () => {
    expect(readMotionMs("--motion-step", withValue("0.54s"))).toBe(540);
  });

  it("52.9 trims the value", () => {
    expect(readMotionMs("--motion-step", withValue("  540ms "))).toBe(540);
  });

  it("52.9 returns 0 for an empty value", () => {
    expect(readMotionMs("--motion-step", withValue(""))).toBe(0);
  });

  it("52.9 returns 0 for a value it cannot parse", () => {
    expect(readMotionMs("--motion-step", withValue("fast"))).toBe(0);
    expect(readMotionMs("--motion-step", withValue("540"))).toBe(0);
    expect(readMotionMs("--motion-step", withValue("msms"))).toBe(0);
  });

  it("52.9 returns 0 for a negative value", () => {
    expect(readMotionMs("--motion-step", withValue("-540ms"))).toBe(0);
  });

  it("52.9 returns 0 when no style sheet gives the property", () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(readMotionMs("--motion-step", document)).toBe(0);
  });

  it("52.9 returns 0 under reduced motion", () => {
    expect(readMotionMs("--motion-step", withValue("540ms", true))).toBe(0);
  });
});
