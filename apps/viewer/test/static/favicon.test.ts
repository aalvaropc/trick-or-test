import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const faviconPath = join(viewerRoot, "src/assets/favicon.svg");

// The six token values of .kiro/steering/bestiary.md, lower case.
const TOKEN_VALUES = ["#0c0e12", "#e9e2d0", "#f2b544", "#4cc38a", "#7a8699", "#e5484d"];

function read(): string {
  return readFileSync(faviconPath, "utf8");
}

/** Walks the tags with a stack; returns the root element names found at depth 0. */
function rootElements(xml: string): string[] {
  const body = xml
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "");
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

describe("favicon", () => {
  it("15.12 src/assets/favicon.svg exists", () => {
    expect(existsSync(faviconPath)).toBe(true);
  });

  it("15.12 favicon.svg is well-formed XML with exactly one root <svg>", () => {
    expect(rootElements(read())).toEqual(["svg"]);
  });

  it("15.12 favicon.svg has no gradient, filter or url(#) reference", () => {
    const text = read();
    expect(text).not.toMatch(/<\s*(linearGradient|radialGradient|filter)\b/i);
    expect(text).not.toMatch(/url\(\s*["']?#/i);
  });

  it("15.12 every colour literal in favicon.svg is one of the six bestiary tokens", () => {
    const text = read();
    const hex = [...text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase());
    expect(hex.length).toBeGreaterThan(0);
    for (const value of hex) expect(TOKEN_VALUES, value).toContain(value);
    expect(text).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/i);
    for (const match of text.matchAll(/\b(?:fill|stroke|stop-color|color)="([^"]*)"/g)) {
      const value = (match[1] ?? "").trim().toLowerCase();
      expect(value === "none" || TOKEN_VALUES.includes(value), value).toBe(true);
    }
  });
});
