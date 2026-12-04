import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = resolve(viewerRoot, "../..");

const ICONS = ["favicon-survivor.svg", "favicon-bones.svg"] as const;
const PAIRS = [...ICONS, "favicon.svg"] as const;

// The four bestiary tokens the tab icons may use, lower case: ink, mist, bone and ember.
const ICON_TOKENS = ["#0c0e12", "#7a8699", "#e9e2d0", "#e5484d"];
const EMBER = "#e5484d";

const source = (name: string): string => join(viewerRoot, "src/assets", name);
const brand = (name: string): string => join(repoRoot, "docs/brand", name);
const read = (name: string): string => readFileSync(source(name), "utf8");

/** Walks the tags with a stack; returns the root element names found at depth 0. */
function rootElements(xml: string): string[] {
  // The icons hold no comment, processing instruction or doctype, so the walk needs no stripping.
  if (/<!--|<\?|<!DOCTYPE/i.test(xml)) {
    throw new Error("a comment, a processing instruction or a doctype in an icon");
  }
  const body = xml;
  const roots: string[] = [];
  const stack: string[] = [];
  for (const match of body.matchAll(
    /<(\/?)([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g,
  )) {
    const [, closing, name = "", , selfClosing] = match;
    if (closing) {
      if (stack.pop() !== name) throw new Error(`mismatched </${name}>`);
    } else {
      if (stack.length === 0) roots.push(name);
      if (!selfClosing) stack.push(name);
    }
  }
  if (stack.length > 0) throw new Error(`unclosed <${stack.at(-1)}>`);
  return roots;
}

const colours = (text: string): string[] =>
  [...text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase());

describe("the two verdict icons (haunted-tab 1.8)", () => {
  it.each(ICONS)("1.8 src/assets/%s exists", (name) => {
    expect(existsSync(source(name))).toBe(true);
  });

  it.each(ICONS)("1.8 %s is well-formed XML with exactly one root <svg>", (name) => {
    expect(rootElements(read(name))).toEqual(["svg"]);
  });

  it.each(ICONS)("1.8 %s has no gradient, filter or url(#) reference", (name) => {
    const text = read(name);
    expect(text).not.toMatch(/<\s*(linearGradient|radialGradient|filter)\b/i);
    expect(text).not.toMatch(/url\(\s*["']?#/i);
  });

  it.each(ICONS)("1.8 every colour of %s is ink, mist, bone or ember", (name) => {
    const text = read(name);
    const hex = colours(text);
    expect(hex.length).toBeGreaterThan(0);
    for (const value of hex) expect(ICON_TOKENS, value).toContain(value);
    expect(text).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/i);
    expect(text).not.toMatch(/\bopacity\b/i);
    for (const match of text.matchAll(/\b(?:fill|stroke|stop-color|color)="([^"]*)"/g)) {
      const value = (match[1] ?? "").trim().toLowerCase();
      expect(value === "none" || ICON_TOKENS.includes(value), value).toBe(true);
    }
  });

  it("1.8 the survivor has lit ember eyes and the bones have no ember at all", () => {
    expect(colours(read("favicon-survivor.svg"))).toContain(EMBER);
    expect(colours(read("favicon-bones.svg"))).not.toContain(EMBER);
  });
});

describe("the brand copies (haunted-tab 1.9, 3.2)", () => {
  it.each(PAIRS)("1.9 docs/brand/%s has the same bytes as src/assets/", (name) => {
    expect(existsSync(brand(name))).toBe(true);
    expect(readFileSync(brand(name)).equals(readFileSync(source(name)))).toBe(true);
  });

  it.each(ICONS)("1.9 docs/brand/README.md has a row for %s", (name) => {
    const readme = readFileSync(join(repoRoot, "docs/brand/README.md"), "utf8");
    const row = readme.split("\n").find((line) => line.startsWith(`| \`${name}\` |`));
    expect(row, name).toBeDefined();
    expect(row ?? "").toMatch(/viewer/i);
  });

  it("3.2 index.html still links today's favicon, once", () => {
    const html = readFileSync(join(viewerRoot, "index.html"), "utf8");
    const links = [...html.matchAll(/<link\b[^>]*\brel="icon"[^>]*>/g)].map((m) => m[0]);
    expect(links).toEqual([
      '<link rel="icon" type="image/svg+xml" href="/src/assets/favicon.svg" />',
    ]);
  });
});
