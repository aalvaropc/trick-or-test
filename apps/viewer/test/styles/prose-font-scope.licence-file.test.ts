import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source";

const LANDING = '.page[data-screen="landing"]';
const VERDICT = '.page[data-screen="verdict"]';
const PROSE = "var(--font-prose)";

/** The elements of the design's face table that get IBM Plex Sans, relative to the Landing scope. */
const PLEX_400 = [
  ".landing__intro",
  ".replay__line",
  ".replay__story",
  ".replay__caption",
  ".replay__legend",
  ".witness__opening",
  ".witness__note",
  ".witness__why-paragraph",
  ".coverage__line",
  ".coverage__caption",
  ".coverage__fact-line",
  ".built__opening",
  ".built__description",
  ".load-run__sentence",
  ".load-run__privacy",
  ".load-run__files",
  ".drop-zone > p",
  ".landing__provenance",
] as const;
const PLEX_600 = [".replay__main", ".built__entry a", ".file-picker .button"] as const;
const PLEX = [...PLEX_400, ...PLEX_600];
const MONO = [
  ".landing__eyebrow",
  ".page__nav",
  ".replay__toggle",
  ".replay__promise-label",
  ".replay__tests-label",
  ".replay__new-label",
  ".replay__group-label",
  ".replay__source",
  ".replay__code",
  ".replay__criterion-id",
  ".replay__plate-caption",
  ".replay__under-label",
  ".replay__under-sub",
  ".replay__footer",
  ".landing__fallback",
  ".witness__label",
  ".witness__subtitle",
  ".witness__links",
  ".witness__table",
  ".witness__code",
  ".coverage__row-label",
  ".coverage__requirement",
  ".coverage__code",
];
const DISPLAY = [
  ".page__title",
  ".replay__heading",
  ".replay__criterion-text",
  ".witness__title",
  ".witness__claim",
  ".coverage__heading",
  ".coverage__fact-heading",
  ".built__title",
  ".load-run__title",
];

/** The table "Prose classes of the Verdict", written by hand. */
const VERDICT_PROSE_400 = [
  "verdict__lead",
  "verdict__figure-caption",
  "verdict__figure-note",
  "verdict__card-note",
  "verdict__card-bug",
  "verdict__block-line",
  "checks__arrow",
  "checks__caption",
  "checks__note",
  "claims__sentence",
  "seal__reason",
  "claim__name",
  "stray-row__kind",
  "strays__note",
  "verdict__foot-note",
  "verdict__foot-files",
] as const;
const VERDICT_PROSE_600 = ["verdict__card-cta"] as const;
const VERDICT_PROSE = [...VERDICT_PROSE_400, ...VERDICT_PROSE_600];
const VERDICT_DISPLAY = [
  "page__title",
  "verdict__block-heading",
  "seal__text",
  "promise-group__title",
  "stray-row__species",
  "verdict__card-text",
];
const VERDICT_DATA = [
  "verdict__run-line",
  "verdict__figure-label",
  "verdict__figure-number",
  "verdict__card-state",
  "verdict__proof",
  "promise-group__number",
  "promise-group__counts",
  "seal__set-aside",
  "claim__file",
  "claim__id",
  "stray-row__count",
  "stray-row__through-line",
  "checks__number",
];

const sheets = readStyleSheets();
const all: CssRule[] = Object.values(sheets).flatMap((css) => parseRules(css));
const prose = all.filter((r) => r.declarations["font-family"] === PROSE);
const lastCompound = (selector: string): string => selector.split(/\s+/).slice(-1)[0] ?? "";
const mentions = (selector: string, cls: string): boolean =>
  new RegExp(`${cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(selector);
/** The font-family values a class is given by any rule that ends on it, in source order. */
const declared = (cls: string): string[] =>
  all
    .filter((r) => lastCompound(r.selector) === cls)
    .flatMap((r) => r.declarations["font-family"] ?? []);
const last = (cls: string): string | undefined => declared(cls).at(-1);
const verdictRules = (cls: string): CssRule[] =>
  prose.filter((r) => r.selector === `${VERDICT} .${cls}`);

describe("prose font rules", () => {
  it('8.2 every class of the Landing Plex list gets var(--font-prose) under .page[data-screen="landing"]', () => {
    for (const rel of PLEX) {
      const selector = `${LANDING} ${rel}`;
      expect(
        prose.some((r) => r.selector === selector),
        selector,
      ).toBe(true);
    }
  });

  it("8.4 no style rule styles the font licences block that left the Landing", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const rule of all) {
      expect(rule.selector, rule.selector).not.toMatch(
        /font-licences|\.landing__end-row (?:details|summary|pre)\b/,
      );
    }
  });

  it("8.2 every rule that uses var(--font-prose) is scoped under .page[data-screen=...] of a screen and under no bare class", () => {
    expect(prose.length).toBeGreaterThan(0);
    for (const rule of prose) {
      expect(rule.selector, rule.selector).toMatch(/^\.page\[data-screen="[a-z-]+"\] \S/);
    }
  });

  it("8.2 the Landing mono and display classes keep var(--font-data) and var(--font-display)", () => {
    for (const rule of prose) {
      for (const cls of [...MONO, ...DISPLAY]) {
        expect(mentions(rule.selector, cls), `${rule.selector} vs ${cls}`).toBe(false);
      }
    }
    for (const cls of ["coverage__row-label", "replay__new-label", "witness__label"]) {
      expect(declared(`.${cls}`), cls).toContain("var(--font-data)");
    }
    for (const cls of ["coverage__fact-heading", "built__title", "load-run__title"]) {
      expect(declared(`.${cls}`), cls).toContain("var(--font-display)");
    }
    for (const cls of [...MONO, ...DISPLAY]) {
      expect(declared(cls), cls).not.toContain(PROSE);
    }
  });

  it("8.2 weights are 400 and 600 and the 700 of the Caught line", () => {
    for (const rel of PLEX_600) {
      const weights = prose
        .filter((r) => r.selector === `${LANDING} ${rel}`)
        .map((r) => r.declarations["font-weight"]);
      expect(weights, rel).toContain("600");
    }
    for (const rel of PLEX_400) {
      for (const rule of prose.filter((r) => r.selector === `${LANDING} ${rel}`)) {
        expect(["400", undefined], rel).toContain(rule.declarations["font-weight"]);
      }
    }
    for (const rule of all) {
      const weight = rule.declarations["font-weight"];
      if (weight === undefined) continue;
      const plexClass = PLEX.some((rel) => rule.selector.endsWith(rel));
      if (!plexClass) continue;
      if (rule.selector === '.replay[data-step="caught"] .replay__line') {
        expect(weight).toBe("700");
      } else {
        expect(["400", "600"], rule.selector).toContain(weight);
      }
    }
  });

  it("8.2 no prose rule uses the font shorthand", () => {
    for (const rule of prose) {
      expect(Object.keys(rule.declarations), rule.selector).not.toContain("font");
    }
    expect(prose.length).toBeGreaterThan(0);
  });

  it("8.6 the --font-prose value ends with sans-serif", () => {
    const tokens = sheets["tokens.css"] ?? "";
    const value = /--font-prose:\s*([^;]+);/.exec(tokens)?.[1]?.trim() ?? "";
    expect(value.endsWith("sans-serif")).toBe(true);
  });

  it("10.5 no hex, rgb(, hsl(, gradient, shadow, filter or url( in a prose rule", () => {
    expect(prose.length).toBeGreaterThan(0);
    for (const rule of prose) {
      for (const [name, value] of Object.entries(rule.declarations)) {
        expect(["box-shadow", "text-shadow", "filter"], rule.selector).not.toContain(name);
        expect(value, `${rule.selector} ${name}`).not.toMatch(
          /#[0-9a-f]{3,8}\b|rgb\(|hsl\(|gradient|url\(/i,
        );
      }
    }
  });

  it("10.6 no font size under 14 CSS pixels in a prose rule", () => {
    expect(prose.length).toBeGreaterThan(0);
    for (const rule of prose) {
      const size = rule.declarations["font-size"];
      if (size === undefined) continue;
      const px = /^([\d.]+)px$/.exec(size)?.[1];
      const rem = /^([\d.]+)rem$/.exec(size)?.[1];
      if (px !== undefined) expect(Number(px), rule.selector).toBeGreaterThanOrEqual(14);
      else if (rem !== undefined)
        expect(Number(rem) * 16, rule.selector).toBeGreaterThanOrEqual(14);
      else expect(size, rule.selector).toMatch(/^var\(--text-/);
    }
  });

  it('18.33 every class of the table Prose classes of the Verdict has a rule under .page[data-screen="verdict"] with font-family var(--font-prose)', () => {
    for (const cls of VERDICT_PROSE) {
      expect(verdictRules(cls).length, cls).toBeGreaterThan(0);
      expect(last(`.${cls}`), cls).toBe(PROSE);
    }
  });

  it("18.33 every Verdict prose rule is weight 400 and verdict__card-cta is 600", () => {
    for (const cls of VERDICT_PROSE_400) {
      for (const rule of verdictRules(cls)) {
        expect(rule.declarations["font-weight"], cls).toBe("400");
      }
    }
    for (const cls of VERDICT_PROSE_600) {
      for (const rule of verdictRules(cls)) {
        expect(rule.declarations["font-weight"], cls).toBe("600");
      }
    }
    for (const rule of prose.filter((r) => r.selector.startsWith(`${VERDICT} `))) {
      expect(Object.keys(rule.declarations).sort(), rule.selector).toEqual([
        "font-family",
        "font-weight",
      ]);
    }
  });

  it("18.33 the titles keep var(--font-display) and the data-font classes of the Verdict keep var(--font-data)", () => {
    for (const cls of VERDICT_DISPLAY) {
      expect(last(`.${cls}`), cls).toBe("var(--font-display)");
    }
    for (const cls of VERDICT_DATA) {
      expect(last(`.${cls}`), cls).toBe("var(--font-data)");
    }
    for (const rule of prose) {
      for (const cls of [...VERDICT_DISPLAY, ...VERDICT_DATA]) {
        expect(mentions(rule.selector, `.${cls}`), `${rule.selector} vs ${cls}`).toBe(false);
      }
    }
  });

  it("18.33 seal__text is not in the prose list and keeps the display font", () => {
    expect(VERDICT_PROSE).not.toContain("seal__text");
    expect(prose.some((r) => mentions(r.selector, ".seal__text"))).toBe(false);
    expect(last(".seal__text")).toBe("var(--font-display)");
  });

  it('18.34 one rule whose selector is exactly .page[data-screen="verdict"] declares font-variant-ligatures: none', () => {
    const rules = all.filter(
      (r) => r.selector === VERDICT && r.declarations["font-variant-ligatures"] === "none",
    );
    expect(rules).toHaveLength(1);
  });
});
