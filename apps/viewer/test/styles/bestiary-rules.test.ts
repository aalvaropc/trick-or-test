import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets, srcRoot } from "./css-source.js";

const SCOPE = '.page[data-screen="bestiary"]';
const PROSE = "var(--font-prose)";
const DISPLAY = "var(--font-display)";

/** The table "Prose classes of the Bestiary" of the design. */
const PROSE_CLASSES = [
  "bestiary__lede",
  "bestiary__line",
  "bestiary__key-text",
  "bestiary__group-line",
  "bestiary__kind",
  "bestiary__fact-text",
  "bestiary__description",
  "bestiary__arrow",
  "bestiary__means",
];

/** The titles that keep the display font. */
const TITLE_CLASSES = [
  "bestiary__heading",
  "bestiary__key-title",
  "bestiary__name",
  "bestiary__lead",
  "bestiary__promise",
  "bestiary__grid-name",
];

const sheets = readStyleSheets();
const own: CssRule[] = parseRules(sheets["bestiary.css"] ?? "");
const all: CssRule[] = Object.values(sheets).flatMap((css) => parseRules(css));

const toPx = (value: string): number[] =>
  [...value.matchAll(/(-?[\d.]+)(px|rem)/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));

describe("the style sheet of the Bestiary", () => {
  it("61.13 bestiary.css exists, holds rules and is imported by main.tsx", () => {
    expect(own.length).toBeGreaterThan(20);
    expect(readFileSync(join(srcRoot, "main.tsx"), "utf8")).toContain(
      'import "./styles/bestiary.css";',
    );
  });

  it("61.13 every selector of bestiary.css is scoped under the Bestiary", () => {
    for (const rule of own) {
      for (const part of rule.selector.split(",")) {
        expect(part.trim().startsWith(SCOPE), rule.selector).toBe(true);
      }
    }
  });

  it("61.13 no other style sheet names a class of the Bestiary", () => {
    for (const [name, css] of Object.entries(sheets)) {
      if (name === "bestiary.css") continue;
      expect(css, name).not.toMatch(/\.bestiary__/);
    }
  });

  it("61.13 every font size of bestiary.css is 14 px or more, in px, rem or clamp of px and vw", () => {
    const sizes = own.flatMap((r) => r.declarations["font-size"] ?? []);
    expect(sizes.length).toBeGreaterThan(10);
    for (const size of sizes) {
      expect(size).toMatch(/^(\d+(\.\d+)?(px|rem)|clamp\(\d+px, [\d.]+vw, \d+px\))$/);
      for (const px of toPx(size)) expect(px, size).toBeGreaterThanOrEqual(14);
    }
  });

  it("61.12 bestiary.css declares no transition and no animation", () => {
    for (const rule of own) {
      for (const property of Object.keys(rule.declarations)) {
        expect(property, rule.selector).not.toMatch(/^(transition|animation)/);
      }
    }
  });

  it("61.14 each prose class has a rule under the Bestiary with var(--font-prose) at weight 400", () => {
    for (const cls of PROSE_CLASSES) {
      const rules = own.filter((r) => r.selector === `${SCOPE} .${cls}`);
      const prose = rules.filter((r) => r.declarations["font-family"] === PROSE);
      expect(prose.length, cls).toBeGreaterThanOrEqual(1);
      for (const r of prose) expect(r.declarations["font-weight"], cls).toBe("400");
    }
  });

  it("61.14 the prose font is given to no other class of the Bestiary", () => {
    for (const rule of own.filter((r) => r.declarations["font-family"] === PROSE)) {
      const cls = rule.selector.slice(SCOPE.length).trim().replace(/^\./, "");
      expect(PROSE_CLASSES, rule.selector).toContain(cls);
    }
  });

  it("61.14 the titles keep the display font", () => {
    for (const cls of TITLE_CLASSES) {
      const families = own
        .filter((r) => r.selector === `${SCOPE} .${cls}`)
        .flatMap((r) => r.declarations["font-family"] ?? []);
      expect(families, cls).toContain(DISPLAY);
      expect(families, cls).not.toContain(PROSE);
    }
  });

  it("61.14 one rule whose selector is exactly the scope sets font-variant-ligatures: none", () => {
    const ligatures = all.filter(
      (r) => r.selector === SCOPE && r.declarations["font-variant-ligatures"] !== undefined,
    );
    expect(ligatures).toHaveLength(1);
    expect(ligatures[0]?.declarations["font-variant-ligatures"]).toBe("none");
  });

  it("61.4 the Species and State plates scale the 320 px drawing down to 200 px, and no creature rule is wider than 320 px", () => {
    const scaled = own.filter(
      (r) => /\.creature svg$/.test(r.selector) && r.declarations.width === "200px",
    );
    expect(scaled.length).toBeGreaterThanOrEqual(1);
    for (const rule of own.filter((r) => /\.creature\b/.test(r.selector))) {
      for (const property of ["width", "min-width", "max-width"]) {
        for (const px of toPx(rule.declarations[property] ?? "")) {
          expect(px, `${rule.selector} ${property}`).toBeLessThanOrEqual(320);
        }
      }
    }
  });
});
