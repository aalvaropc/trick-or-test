import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets, viewerRoot } from "./css-source.js";

const sheets = readStyleSheets();
const base = parseRules(sheets["base.css"] ?? "").filter((r) => r.context.length === 0);
const steeringPath = join(viewerRoot, "..", "..", ".kiro", "steering", "bestiary.md");

/** The six colour tokens of the steering, with their values. */
function steeringTokens(): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of readFileSync(steeringPath, "utf8").split("\n")) {
    const match = /^\|\s*`--([a-z]+)`\s*\|\s*`(#[0-9A-Fa-f]{6})`/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) values.set(match[1], match[2]);
  }
  return values;
}

/** WCAG 2 relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const declared = (selector: string, property: string): string | undefined => {
  const rule = base.find((r) => r.selector === selector && r.declarations[property] !== undefined);
  return rule?.declarations[property];
};

const tokenOf = (value: string | undefined): string | undefined =>
  /^var\(--([a-z]+)\)$/.exec(value ?? "")?.[1];

const WEBKIT = [
  "::-webkit-scrollbar",
  "::-webkit-scrollbar-track",
  "::-webkit-scrollbar-thumb",
  "::-webkit-scrollbar-thumb:hover",
  "::-webkit-scrollbar-corner",
];

describe("scrollbars", () => {
  it("10.13 every element takes a thin scrollbar with a mist thumb on an ink track", () => {
    expect(declared("*", "scrollbar-color")).toBe("var(--mist) var(--ink)");
    expect(declared("*", "scrollbar-width")).toBe("thin");
  });

  it("10.13 the webkit rules give an ink track and corner, a mist thumb and a bone thumb on hover", () => {
    expect(declared("::-webkit-scrollbar", "width")).toMatch(/^\d+px$/);
    expect(declared("::-webkit-scrollbar", "height")).toMatch(/^\d+px$/);
    expect(declared("::-webkit-scrollbar-track", "background")).toBe("var(--ink)");
    expect(declared("::-webkit-scrollbar-corner", "background")).toBe("var(--ink)");
    expect(declared("::-webkit-scrollbar-thumb", "background")).toBe("var(--mist)");
    expect(declared("::-webkit-scrollbar-thumb:hover", "background")).toBe("var(--bone)");
  });

  it("10.13 every colour of the scrollbar rules is a colour token of the steering", () => {
    const tokens = steeringTokens();
    const rules = base.filter((r) => r.selector === "*" || WEBKIT.includes(r.selector));
    const colours: string[] = [];
    for (const rule of rules) {
      for (const [property, value] of Object.entries(rule.declarations)) {
        if (property === "scrollbar-color") colours.push(...value.split(/\s+/));
        else if (property === "background" || property.endsWith("color")) colours.push(value);
        if (property.startsWith("border") && value.includes("var(")) {
          colours.push(value.replace(/^.*?(var\([^)]*\)).*$/, "$1"));
        }
      }
    }
    expect(colours.length).toBeGreaterThanOrEqual(7);
    for (const colour of colours) {
      const token = tokenOf(colour);
      expect(token, colour).toBeDefined();
      expect(tokens.has(token ?? ""), colour).toBe(true);
    }
  });

  it("10.13 the thumb and the thumb on hover each have at least 4.5:1 contrast on the track", () => {
    const tokens = steeringTokens();
    const [thumb, track] = (declared("*", "scrollbar-color") ?? "").split(/\s+/).map(tokenOf);
    const hover = tokenOf(declared("::-webkit-scrollbar-thumb:hover", "background"));
    const webkitThumb = tokenOf(declared("::-webkit-scrollbar-thumb", "background"));
    const webkitTrack = tokenOf(declared("::-webkit-scrollbar-track", "background"));
    const pairs = [
      [thumb, track],
      [webkitThumb, webkitTrack],
      [hover, webkitTrack],
    ];
    for (const [fg, bg] of pairs) {
      const a = tokens.get(fg ?? "");
      const b = tokens.get(bg ?? "");
      expect(a, `--${fg}`).toBeDefined();
      expect(b, `--${bg}`).toBeDefined();
      expect(contrast(a ?? "", b ?? ""), `--${fg} on --${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("10.13 no other style sheet sets a scrollbar colour, width or webkit scrollbar rule", () => {
    for (const [name, css] of Object.entries(sheets)) {
      if (name === "base.css") continue;
      expect(css, name).not.toMatch(/scrollbar-(color|width)|::-webkit-scrollbar/);
    }
  });
});
