import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source";

const SPECIMEN = '.page[data-screen="specimen"]';
const PROSE = "var(--font-prose)";

/** The table "Prose classes of the Autopsy", written by hand. All are weight 400. */
const AUTOPSY_PROSE = [
  "specimen__description",
  "specimen__same-line-sentence",
  "specimen__same-line-state",
  "specimen__proof-opening",
  "witness__note",
  "specimen__claim-intro",
  "specimen__test-name",
  "specimen__claim-note",
  "specimen__caught-sentence",
  "specimen__kill-class-note",
  "specimen__no-names",
  "specimen__hidden-note",
] as const;

/** Titles: the selector as written under the Autopsy scope. */
const AUTOPSY_DISPLAY = [".specimen__section h2", ".specimen__promise"] as const;

/** Code, numbers, labels, ids and file names. */
const AUTOPSY_DATA = [
  "specimen__where",
  "specimen__caption",
  "specimen__seal-text",
  "specimen__change-box",
  "specimen__change-text",
  "specimen__test-file",
  "specimen__claim-sentence",
  "specimen__claim-ids",
  "specimen__failed-count",
  "specimen__same-line-text",
  "specimen__test-code",
  "specimen__test-kind",
] as const;

const sheets = readStyleSheets();
const all: CssRule[] = Object.values(sheets).flatMap((css) => parseRules(css));
const scoped = all.filter((r) => r.selector === SPECIMEN || r.selector.startsWith(`${SPECIMEN} `));
const proseRules = scoped.filter((r) => r.declarations["font-family"] === PROSE);
const specimenCss = sheets["specimen.css"] ?? "";
const specimenRules = parseRules(specimenCss);

/** The last font-family that a rule under the Autopsy scope gives to a selector, in source order. */
const lastFamily = (selector: string): string | undefined =>
  scoped
    .filter((r) => r.selector === `${SPECIMEN} ${selector}`)
    .flatMap((r) => r.declarations["font-family"] ?? [])
    .at(-1);

describe("prose font of the Autopsy", () => {
  it('27.12 every class of the table Prose classes of the Autopsy has a rule under .page[data-screen="specimen"] with font-family var(--font-prose) and weight 400', () => {
    for (const cls of AUTOPSY_PROSE) {
      const rules = proseRules.filter((r) => r.selector === `${SPECIMEN} .${cls}`);
      expect(rules.length, cls).toBeGreaterThan(0);
      for (const rule of rules) {
        expect(rule.declarations["font-weight"], cls).toBe("400");
        expect(Object.keys(rule.declarations).sort(), cls).toEqual(["font-family", "font-weight"]);
      }
      expect(lastFamily(`.${cls}`), cls).toBe(PROSE);
    }
  });

  it("27.12 no other class of the Autopsy scope gets var(--font-prose)", () => {
    const allowed = new Set(AUTOPSY_PROSE.map((cls) => `${SPECIMEN} .${cls}`));
    for (const rule of proseRules) {
      expect(allowed.has(rule.selector), rule.selector).toBe(true);
    }
  });

  it("27.12 the titles keep var(--font-display) and the code, numbers, labels and ids keep var(--font-data)", () => {
    for (const selector of AUTOPSY_DISPLAY) {
      expect(lastFamily(selector), selector).toBe("var(--font-display)");
    }
    for (const cls of AUTOPSY_DATA) {
      expect(lastFamily(`.${cls}`), cls).toBe("var(--font-data)");
    }
  });

  it('27.13 one rule whose selector is exactly .page[data-screen="specimen"] declares font-variant-ligatures none', () => {
    const rules = all.filter(
      (r) => r.selector === SPECIMEN && r.declarations["font-variant-ligatures"] === "none",
    );
    expect(rules).toHaveLength(1);
  });

  it('27.13 no transition and no animation is declared under .page[data-screen="specimen"]', () => {
    expect(scoped.length).toBeGreaterThan(0);
    for (const rule of scoped) {
      for (const name of Object.keys(rule.declarations)) {
        expect(name, rule.selector).not.toMatch(/^(transition|animation)/);
      }
    }
  });

  it("27.14 no gradient, shadow, filter or url( and no font size under 14px in specimen.css", () => {
    expect(specimenCss.length).toBeGreaterThan(0);
    expect(specimenCss).not.toMatch(/gradient|shadow|filter|url\(/i);
    expect(specimenRules.length).toBeGreaterThan(0);
    for (const rule of specimenRules) {
      expect(Object.keys(rule.declarations), rule.selector).not.toContain("font");
      const size = rule.declarations["font-size"];
      if (size === undefined) continue;
      if (size.startsWith("var(")) {
        expect(size, rule.selector).toMatch(/^var\(--text-/);
        continue;
      }
      const pixels = [...size.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]));
      const rems = [...size.matchAll(/([\d.]+)rem/g)].map((m) => Number(m[1]) * 16);
      const sizes = [...pixels, ...rems];
      expect(sizes.length, `${rule.selector} ${size}`).toBeGreaterThan(0);
      for (const px of sizes) expect(px, `${rule.selector} ${size}`).toBeGreaterThanOrEqual(14);
    }
  });
});
