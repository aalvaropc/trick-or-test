import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source";

const SCOPE = '.page[data-screen="landing"]';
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
  ".landing__end-row summary",
  ".landing__end-row details > p",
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
  ".font-licences__text",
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

const sheets = readStyleSheets();
const all: CssRule[] = Object.values(sheets).flatMap((css) => parseRules(css));
const prose = all.filter((r) => r.declarations["font-family"] === PROSE);

const lastCompound = (selector: string): string => selector.split(/\s+/).slice(-1)[0] ?? "";
const mentions = (selector: string, cls: string): boolean =>
  new RegExp(`${cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(selector);

describe("prose font rules", () => {
  it('8.2 every class of the Plex list gets var(--font-prose) under .page[data-screen="landing"] and no bare-class rule uses it', () => {
    for (const rel of PLEX) {
      const selector = `${SCOPE} ${rel}`;
      expect(
        prose.some((r) => r.selector === selector),
        selector,
      ).toBe(true);
    }
    for (const rule of prose) {
      expect(rule.selector.startsWith(`${SCOPE} `), rule.selector).toBe(true);
    }
  });

  it("8.2 the mono and display classes of the table keep var(--font-data) and var(--font-display)", () => {
    for (const rule of prose) {
      for (const cls of [...MONO, ...DISPLAY]) {
        expect(mentions(rule.selector, cls), `${rule.selector} vs ${cls}`).toBe(false);
      }
    }
    // A class may have an earlier rule that another rule overrides, so check the set it declares.
    const declared = (cls: string): string[] =>
      all
        .filter((r) => lastCompound(r.selector) === cls)
        .flatMap((r) => r.declarations["font-family"] ?? []);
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

  it("8.2 weight 600 is set on .replay__main, .built__entry a and the Choose files button, and no other weight than 400 and 600 is set on a Plex rule, except the 700 that .replay__line declares on Caught", () => {
    for (const rel of PLEX_600) {
      const weights = prose
        .filter((r) => r.selector === `${SCOPE} ${rel}`)
        .map((r) => r.declarations["font-weight"]);
      expect(weights, rel).toContain("600");
    }
    for (const rel of PLEX_400) {
      for (const rule of prose.filter((r) => r.selector === `${SCOPE} ${rel}`)) {
        expect(["400", undefined], rel).toContain(rule.declarations["font-weight"]);
      }
    }
    // Every rule that sets a weight on a Plex class, in any sheet.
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

  it("8.2 no rule uses the font shorthand", () => {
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

  it("10.5 no hex, rgb(, hsl(, gradient, box-shadow, text-shadow, filter or url( was added", () => {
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

  it("10.6 no font size under 14 CSS pixels was added", () => {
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
});
