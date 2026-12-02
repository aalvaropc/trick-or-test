import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source.js";

const sheets = readStyleSheets();
const plainCss = sheets["plain.css"] ?? "";
const plainRules: CssRule[] = parseRules(plainCss);

const PLAIN = '.page[data-screen="plain"]';

describe("the prose of the Plain view", () => {
  it('35.10 plain__lead has a rule under .page[data-screen="plain"] with font-family var(--font-prose) and weight 400, declaring font-family and font-weight only', () => {
    const prose = plainRules.filter(
      (r) =>
        r.selector === `${PLAIN} .plain__lead` &&
        r.context.length === 0 &&
        r.declarations["font-family"] !== undefined,
    );
    expect(prose).toHaveLength(1);
    expect(prose[0]?.declarations).toEqual({
      "font-family": "var(--font-prose)",
      "font-weight": "400",
    });
  });

  it("35.10 the counts, the table headers and the cells keep var(--font-data)", () => {
    const all = Object.values(sheets).flatMap((css) => parseRules(css));
    for (const selector of [
      ".table-scroll table",
      `${PLAIN} .state-counts dd`,
      `${PLAIN} .state-counts dt`,
    ]) {
      const families = all
        .filter((r) => r.selector === selector)
        .map((r) => r.declarations["font-family"])
        .filter((v) => v !== undefined);
      expect(families, selector).toContain("var(--font-data)");
      expect(families, selector).not.toContain("var(--font-prose)");
    }
    const proseSelectors = plainRules
      .filter((r) => r.declarations["font-family"] === "var(--font-prose)")
      .map((r) => r.selector);
    expect(proseSelectors).toEqual([`${PLAIN} .plain__lead`]);
  });

  it('35.10 one rule whose selector is exactly .page[data-screen="plain"] declares font-variant-ligatures none', () => {
    const everywhere = Object.values(sheets).flatMap((css) =>
      parseRules(css).filter(
        (r) => r.selector === PLAIN && r.declarations["font-variant-ligatures"] !== undefined,
      ),
    );
    expect(everywhere).toHaveLength(1);
    expect(everywhere[0]?.declarations["font-variant-ligatures"]).toBe("none");
  });

  it("35.8 no rule of plain.css uses the amber token", () => {
    expect(plainCss.length).toBeGreaterThan(0);
    expect(plainCss).not.toMatch(/--amber/);
  });

  it('34.10 no transition and no animation is declared under .page[data-screen="plain"]', () => {
    const scoped = Object.values(sheets)
      .flatMap((css) => parseRules(css))
      .filter((r) => r.selector.startsWith(PLAIN));
    expect(scoped.length).toBeGreaterThan(0);
    for (const r of scoped) {
      for (const property of Object.keys(r.declarations)) {
        expect(property, r.selector).not.toMatch(/^(transition|animation)/);
      }
    }
  });

  it("34.11 no gradient, shadow, filter or url( and no font size under 14px in plain.css", () => {
    expect(plainCss.length).toBeGreaterThan(0);
    expect(plainCss).not.toMatch(/gradient|shadow|filter|url\(/);
    const sizes = plainRules.filter((r) => r.declarations["font-size"] !== undefined);
    expect(sizes.length).toBeGreaterThan(0);
    for (const r of sizes) {
      const lengths = (r.declarations["font-size"] ?? "").match(/\d+(\.\d+)?px/g) ?? [];
      expect(lengths.length, r.selector).toBeGreaterThan(0);
      for (const length of lengths) {
        expect(Number.parseFloat(length), r.selector).toBeGreaterThanOrEqual(14);
      }
    }
  });
});
