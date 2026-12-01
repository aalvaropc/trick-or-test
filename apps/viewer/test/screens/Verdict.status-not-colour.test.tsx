import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OUTCOME_TEXT } from "../../src/screens/verdict/claims.js";
import { SealDrawing } from "../../src/screens/verdict/SealGrid.js";
import { parseRules, readStyleSheets } from "../styles/css-source.js";
import { demoRun, fixtureRun, renderVerdict } from "./verdict-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const pairs = <T,>(items: readonly T[]): [T, T][] =>
  items.flatMap((a, i) => items.slice(i + 1).map((b): [T, T] => [a, b]));

const SEAL_KINDS = ["closed", "cracked", "empty", "skipped", "unrecognised"] as const;
const OUTCOMES = ["held", "not-held-others", "not-held-none", "unchecked", "unknown"] as const;

/** The markup of a Seal with every colour replaced by one placeholder. */
const sealMarkup = (kind: (typeof SEAL_KINDS)[number]): string => {
  const { container } = render(<SealDrawing kind={kind} />);
  return container.innerHTML.replace(/var\(--[\w-]+\)|#[0-9a-fA-F]{3,8}\b/g, "COLOUR");
};

/** The shape rules of one outcome mark: every declaration except the colour ones. */
const shapeOf = (outcome: string): string => {
  const colour = new Set(["color", "background-color", "border-color"]);
  const own = new RegExp(`\\[data-outcome="${outcome}"\\] \\.claim__mark(::(?:before|after))?$`);
  return parseRules(Object.values(readStyleSheets()).join("\n"))
    .map((r) => ({ match: own.exec(r.selector), r }))
    .filter((entry) => entry.match !== null)
    .map(({ match, r }) => {
      const declarations = Object.entries(r.declarations)
        .filter(([property]) => !colour.has(property))
        .map(([property, value]) => `${property}:${value.replace(/var\(--[\w-]+\)/g, "COLOUR")}`)
        .sort();
      return `${match?.[1] ?? "self"}{${declarations.join(";")}}`;
    })
    .sort()
    .join(" ");
};

describe("Verdict status is not colour alone", () => {
  it("18.31 each pair of the five Seal kinds differs in markup other than colour", () => {
    const markup = SEAL_KINDS.map((kind) => [kind, sealMarkup(kind)] as const);
    expect(pairs(markup)).toHaveLength(10);
    for (const [[a, markupA], [b, markupB]] of pairs(markup)) {
      expect(markupA, `${a} against ${b}`).not.toBe(markupB);
    }
  });

  it("18.31 each pair of the five claim outcomes differs in shape rule and in outcome text", () => {
    const shapes = OUTCOMES.map((outcome) => [outcome, shapeOf(outcome)] as const);
    for (const [outcome, shape] of shapes) {
      expect(shape, `${outcome} has a shape rule`).not.toBe("");
    }
    for (const [[a, shapeA], [b, shapeB]] of pairs(shapes)) {
      expect(shapeA, `shape of ${a} against ${b}`).not.toBe(shapeB);
      expect(OUTCOME_TEXT[a], `text of ${a} against ${b}`).not.toBe(OUTCOME_TEXT[b]);
    }
  });

  it("18.31 the two square states differ in text and not in markup colour: the squares of a row carry no text, so the test reads the line G got through and the accessible name of the group of squares, and two rows with different G have different names", () => {
    const { container } = renderVerdict(fixtureRun());
    const rows = Array.from(container.querySelectorAll(".stray-row"));
    const seen = new Map<number, string>();
    for (const row of rows) {
      const group = row.querySelector(".stray-row__squares");
      expect(group?.getAttribute("role")).toBe("img");
      expect(group, "group of squares").not.toBeNull();
      expect(group?.textContent?.trim()).toBe("");
      const name = group?.getAttribute("aria-label") ?? "";
      const match = /^(.+): (\d+) of (\d+) caught, (\d+) got through$/.exec(name);
      expect(match, name).not.toBeNull();
      const through = Number(match?.[4]);
      const line = row.querySelector(".stray-row__through-line");
      if (through >= 1) expect(line?.textContent?.trim()).toBe(`${through} got through`);
      else expect(line).toBeNull();
      seen.set(through, name);
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
    expect(new Set(seen.values()).size).toBe(seen.size);
  });

  it("18.31 the figures differ by their words", () => {
    for (const run of [fixtureRun(), demoRun("before"), demoRun("after")]) {
      const { container, unmount } = renderVerdict(run);
      // The words of a figure are the label of its entry and the caption of its value.
      const captions = Array.from(container.querySelectorAll(".verdict__figures dd")).map((dd) => {
        const label = dd.closest(".verdict__figure")?.querySelector("dt")?.textContent ?? "";
        return `${label} ${(dd.textContent ?? "").replace(/\d+/g, "").trim()}`
          .replace(/\d+/g, "")
          .trim();
      });
      expect(captions.length).toBeGreaterThan(5);
      expect(new Set(captions).size).toBe(captions.length);
      unmount();
    }
  });
});
