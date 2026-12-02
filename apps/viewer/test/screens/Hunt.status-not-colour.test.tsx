import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SEAL_KIND, SealDrawing } from "../../src/screens/verdict/SealGrid.js";
import { fixtureRun, renderHunt, richRun } from "./hunt-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const pairs = <T,>(items: readonly T[]): [T, T][] =>
  items.flatMap((a, i) => items.slice(i + 1).map((b): [T, T] => [a, b]));

const STATUSES = ["guarded", "unguarded", "unattacked", "skipped", "unrecognised"] as const;

/** The markup of a Seal with every colour replaced by one placeholder. */
const sealMarkup = (status: (typeof STATUSES)[number]): string => {
  const { container, unmount } = render(<SealDrawing kind={SEAL_KIND[status].kind} />);
  const markup = container.innerHTML.replace(/var\(--[\w-]+\)|#[0-9a-fA-F]{3,8}\b/g, "COLOUR");
  unmount();
  return markup;
};

/** The words of the Coverage line: each part without its count and its list of ids. */
const coverageWords = (line: string): string[] =>
  line.split(" · ").map((part) =>
    part
      .replace(/^\d+\s+/, "")
      .replace(/:.*$/, "")
      .trim(),
  );

describe("History status is not colour alone", () => {
  it("32.12 each pair of coverage statuses differs in markup other than colour (the Seals)", () => {
    const markup = STATUSES.map((status) => [status, sealMarkup(status)] as const);
    expect(pairs(markup)).toHaveLength(10);
    for (const [[a, markupA], [b, markupB]] of pairs(markup)) {
      expect(markupA, `${a} against ${b}`).not.toBe(markupB);
    }
  });

  it("32.12 each pair of coverage statuses differs in words (the Coverage line and the legend)", () => {
    const { container } = renderHunt(richRun());
    const legend = Array.from(container.querySelectorAll(".hunt__legend-entry")).map((entry) =>
      (entry.textContent ?? "").trim(),
    );
    expect(legend).toHaveLength(4);
    expect(new Set(legend).size).toBe(4);
    // A part with a count of 0 is left out of a line, so the words are read over every row.
    const lines = Array.from(container.querySelectorAll(".hunt__coverage"));
    expect(lines.length).toBeGreaterThan(0);
    const words = [...new Set(lines.flatMap((l) => coverageWords(l.textContent ?? "")))];
    expect(words).toHaveLength(4);
    expect([...words].sort()).toEqual([...legend].sort());
  });

  it("32.12 got through and caught differ by their words", () => {
    const { container } = renderHunt(fixtureRun());
    const lines = Array.from(container.querySelectorAll(".hunt__survivors"));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      const text = (line.textContent ?? "").replace(/\d+/g, "N");
      expect(text).toContain("N caught");
      expect(text).toContain("N got through");
      const caught = line.querySelector("strong");
      const through = line.querySelector(".hunt__through");
      expect((caught?.textContent ?? "").replace(/\d+/g, "").trim()).toBe("");
      expect((through?.textContent ?? "").replace(/\d+/g, "").trim()).toBe("got through");
      expect(text.indexOf("caught")).not.toBe(text.indexOf("got through"));
    }
  });
});
