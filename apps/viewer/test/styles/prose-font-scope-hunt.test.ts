import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source.js";

const sheets = readStyleSheets();
const huntCss = sheets["hunt.css"] ?? "";
const plainCss = sheets["plain.css"] ?? "";
const huntRules: CssRule[] = parseRules(huntCss);

const HUNT = '.page[data-screen="hunt"]';

/** The classes of the table "Prose classes of the History", written by hand. */
const PROSE_CLASSES = [
  "hunt__lead",
  "hunt__newly-caught",
  "hunt__newly-guarded",
  "hunt__foot-note",
];

/** The classes that keep the data font. */
const DATA_CLASSES = [
  "hunt__run-column",
  "hunt__legend",
  "hunt__coverage",
  "hunt__survivors",
  "hunt__seal-number",
  "hunt__entry summary",
];

describe("the prose of the History", () => {
  it('35.10 every class of the table Prose classes of the History (the lead paragraph, hunt__newly-caught, hunt__newly-guarded and hunt__foot-note) has a rule under .page[data-screen="hunt"] with font-family var(--font-prose) and weight 400, each declaring font-family and font-weight only', () => {
    for (const name of PROSE_CLASSES) {
      const prose = huntRules.filter(
        (r) =>
          r.selector === `${HUNT} .${name}` &&
          r.context.length === 0 &&
          r.declarations["font-family"] !== undefined,
      );
      expect(prose, name).toHaveLength(1);
      expect(prose[0]?.declarations, name).toEqual({
        "font-family": "var(--font-prose)",
        "font-weight": "400",
      });
    }
  });

  it("35.10 the run column, the legend, the Coverage line, the Result line, the Seal numbers and the summary keep var(--font-data)", () => {
    for (const name of DATA_CLASSES) {
      const families = huntRules
        .filter((r) => r.selector === `${HUNT} .${name}`)
        .map((r) => r.declarations["font-family"])
        .filter((v) => v !== undefined);
      expect(families, name).toContain("var(--font-data)");
      expect(families, name).not.toContain("var(--font-prose)");
    }
  });

  it('35.10 one rule whose selector is exactly .page[data-screen="hunt"] declares font-variant-ligatures none', () => {
    const ligatures = huntRules.filter(
      (r) => r.selector === HUNT && r.declarations["font-variant-ligatures"] !== undefined,
    );
    expect(ligatures).toHaveLength(1);
    expect(ligatures[0]?.declarations["font-variant-ligatures"]).toBe("none");
    const everywhere = Object.values(sheets).flatMap((css) =>
      parseRules(css).filter(
        (r) => r.selector === HUNT && r.declarations["font-variant-ligatures"] !== undefined,
      ),
    );
    expect(everywhere).toHaveLength(1);
  });

  it("35.10 no rule of hunt.css uses the font shorthand", () => {
    expect(huntCss.length).toBeGreaterThan(0);
    for (const r of huntRules) {
      expect(Object.keys(r.declarations), r.selector).not.toContain("font");
    }
  });

  it("35.8 no rule of hunt.css or plain.css uses the amber token", () => {
    expect(huntCss.length).toBeGreaterThan(0);
    expect(huntCss).not.toMatch(/--amber/);
    expect(plainCss).not.toMatch(/--amber/);
  });

  it('32.11 no transition and no animation is declared under .page[data-screen="hunt"]', () => {
    const scoped = Object.values(sheets)
      .flatMap((css) => parseRules(css))
      .filter((r) => r.selector.startsWith(HUNT));
    expect(scoped.length).toBeGreaterThan(0);
    for (const r of scoped) {
      for (const property of Object.keys(r.declarations)) {
        expect(property, r.selector).not.toMatch(/^(transition|animation)/);
      }
    }
  });

  it("32.13 no gradient, shadow, filter or url( and no font size under 14px in hunt.css", () => {
    expect(huntCss.length).toBeGreaterThan(0);
    expect(huntCss).not.toMatch(/gradient|shadow|filter|url\(/);
    const sizes = huntRules.filter((r) => r.declarations["font-size"] !== undefined);
    expect(sizes.length).toBeGreaterThan(0);
    for (const r of sizes) {
      const value = r.declarations["font-size"] ?? "";
      const lengths = value.match(/\d+(\.\d+)?px/g) ?? [];
      expect(lengths.length, r.selector).toBeGreaterThan(0);
      for (const length of lengths) {
        expect(Number.parseFloat(length), r.selector).toBeGreaterThanOrEqual(14);
      }
    }
  });
});
