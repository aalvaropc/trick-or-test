import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type CssRule, listFiles, parseRules, readStyleSheets, srcRoot } from "./css-source.js";

const sheets = readStyleSheets();
const allCss = Object.values(sheets).join("\n");
const rules: CssRule[] = parseRules(allCss);

const base = (selector: string): CssRule[] =>
  rules.filter((r) => r.selector === selector && r.context.length === 0);
const declared = (selector: string, property: string): string | undefined =>
  base(selector)
    .map((r) => r.declarations[property])
    .filter((v) => v !== undefined)
    .at(-1);

/** Custom properties declared on `:root`. */
const tokens: Record<string, string> = {};
for (const r of rules.filter((x) => x.selector === ":root")) {
  for (const [name, value] of Object.entries(r.declarations)) {
    if (name.startsWith("--")) tokens[name] = value;
  }
}

/** A length in CSS pixels. `clamp` and `min` yield their smallest argument, `var` is resolved. */
function toPx(value: string): number {
  const v = value.trim();
  const fn = /^(clamp|min)\((.*)\)$/.exec(v);
  if (fn !== null) {
    const args = (fn[2] ?? "").split(",").filter((a) => /(px|rem)\s*$/.test(a.trim()));
    return Math.min(...args.map(toPx));
  }
  const variable = /^var\((--[\w-]+)\)$/.exec(v);
  if (variable !== null) {
    const resolved = tokens[variable[1] ?? ""];
    if (resolved === undefined) throw new Error(`unknown token ${v}`);
    return toPx(resolved);
  }
  const px = /^(-?[\d.]+)px$/.exec(v);
  if (px !== null) return Number(px[1]);
  const rem = /^(-?[\d.]+)rem$/.exec(v);
  if (rem !== null) return Number(rem[1]) * 16;
  throw new Error(`cannot resolve length "${value}"`);
}

const SINGLE_COLUMN = /^(minmax\(0,\s*1fr\)|1fr)$/;
const MIN_WIDTH_768_OR_MORE = /^@media \(min-width: (768|1024)px\)$/;
const VERDICT = '.page[data-screen="verdict"]';
const sources = listFiles(srcRoot)
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => ({ file: f, text: readFileSync(join(srcRoot, f), "utf8") }));

describe("frame rules", () => {
  it("bestiary-viewer 13.4 the page frame is centred with the maximum width and --page-pad is 24px", () => {
    const frame = base(".page")[0]?.declarations;
    expect(frame?.["max-width"]).toBe("var(--page-max)");
    expect(frame?.margin).toMatch(/\bauto\b/);
    expect(frame?.padding).toContain("var(--page-pad)");
    expect(toPx("var(--page-max)")).toBe(1280);
    expect(toPx("var(--page-pad)")).toBe(24);
  });

  it("bestiary-viewer 13.4 one narrow .page rule with 1rem of side padding and no second one", () => {
    const narrow = rules.filter(
      (r) => r.selector === ".page" && r.context.join() === "@media (max-width: 767px)",
    );
    expect(narrow).toHaveLength(1);
    expect(narrow[0]?.declarations["padding-left"]).toBe("1rem");
    expect(narrow[0]?.declarations["padding-right"]).toBe("1rem");
  });

  it("bestiary-viewer 13.21 a grid is one column by default and gains columns only from 768px", () => {
    // Checked for the Verdict scope and the grid of its promise groups; the committed rules of
    // other screens keep their own columns.
    const grids = rules.filter(
      (r) =>
        (r.selector.startsWith(VERDICT) || r.selector === ".seal-grid") &&
        r.declarations["grid-template-columns"] !== undefined,
    );
    expect(grids.length).toBeGreaterThan(0);
    for (const r of grids) {
      const columns = r.declarations["grid-template-columns"] ?? "";
      if (r.context.length === 0) {
        expect(columns, r.selector).toMatch(SINGLE_COLUMN);
      } else {
        expect(r.context.join(), r.selector).toMatch(MIN_WIDTH_768_OR_MORE);
      }
    }
  });

  it("bestiary-viewer 13.21 .table-scroll scrolls inside its box", () => {
    expect(declared(".table-scroll", "overflow-x")).toBe("auto");
    expect(declared(".table-scroll", "max-width")).toBe("100%");
  });

  it("bestiary-viewer 13.18 no creature container is wider than 320px and creatures only scale down", () => {
    const containers = rules.filter((r) =>
      /(^|[\s.])(creature|seal__drawing)(?![\w-])/.test(r.selector),
    );
    expect(containers.length).toBeGreaterThan(0);
    for (const r of containers) {
      for (const property of ["width", "min-width", "max-width", "flex-basis"]) {
        const value = r.declarations[property];
        if (value === undefined || /^(100%|auto)$/.test(value)) continue;
        for (const length of value.match(/-?[\d.]+(px|rem)/g) ?? []) {
          expect(toPx(length), `${r.selector} ${property}`).toBeLessThanOrEqual(320);
        }
      }
    }
    const scaled = rules.find((r) => r.selector === ".creature svg");
    expect(scaled?.declarations["max-width"]).toBe("100%");
    expect(scaled?.declarations.height).toBe("auto");
  });

  it("bestiary-viewer 10.4 no font size is under 14px", () => {
    const sizes: { selector: string; value: string }[] = [];
    for (const r of rules) {
      const value = r.declarations["font-size"];
      if (value !== undefined) sizes.push({ selector: r.selector, value });
    }
    for (const [name, value] of Object.entries(tokens)) {
      if (name.startsWith("--text-")) sizes.push({ selector: name, value });
    }
    expect(sizes.length).toBeGreaterThan(10);
    for (const { selector, value } of sizes) {
      expect(toPx(value), `${selector} ${value}`).toBeGreaterThanOrEqual(14);
    }
  });

  it("bestiary-viewer 13.25 no gradient, filter or shadow", () => {
    for (const [name, css] of Object.entries(sheets)) {
      expect(css, name).not.toMatch(/gradient\(/i);
      expect(css, name).not.toMatch(/filter\s*:/i);
      expect(css, name).not.toMatch(/box-shadow\s*:/i);
      expect(css, name).not.toMatch(/text-shadow\s*:/i);
      expect(css, name).not.toMatch(/drop-shadow\(/i);
    }
  });

  it("bestiary-viewer 10.9 no url(", () => {
    expect(allCss).not.toMatch(/url\(/i);
  });

  it("bestiary-viewer 13.18 no img element in any source", () => {
    const withImg = sources.filter((s) => /<img[\s/>]/.test(s.text)).map((s) => s.file);
    expect(withImg).toEqual([]);
  });
});
