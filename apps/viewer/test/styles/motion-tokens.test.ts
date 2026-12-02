import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets, stylesRoot } from "./css-source.js";

const sheets = readStyleSheets();
const motion = sheets["motion.css"] ?? "";
const rules = parseRules(motion);

const TOKENS: Record<string, string> = {
  "--motion-screen": "180ms",
  "--motion-appear": "400ms",
  "--motion-step": "540ms",
  "--motion-rise": "6px",
  "--motion-ease-out": "cubic-bezier(0.2, 0, 0, 1)",
  "--motion-ease-in-out": "cubic-bezier(0.4, 0, 0.2, 1)",
};

const VT = [
  "::view-transition-group(root)",
  "::view-transition-old(root)",
  "::view-transition-new(root)",
];

const rootBlocks = rules.filter((r) => r.selector === ":root" && r.context.length === 0);
const added = rules.filter((r) => r.selector === ":root" || r.selector.includes("view-transition"));

describe("motion tokens", () => {
  it("50.1 the six tokens sit in one :root block of motion.css with their values", () => {
    expect(rootBlocks).toHaveLength(1);
    for (const [name, value] of Object.entries(TOKENS)) {
      expect(rootBlocks[0]?.declarations[name]).toBe(value);
    }
  });

  it("50.1 tokens.css declares no motion token", () => {
    const tokens = readFileSync(join(stylesRoot, "tokens.css"), "utf8");
    expect(tokens).not.toMatch(/--motion-/);
  });

  it("50.2 the three root pseudo-elements take the screen duration and the in-out easing", () => {
    for (const selector of VT) {
      const rule = rules.find(
        (r) =>
          r.selector === selector &&
          r.context.join() === "@media (prefers-reduced-motion: no-preference)",
      );
      expect(rule?.declarations["animation-duration"]).toBe("var(--motion-screen)");
      expect(rule?.declarations["animation-timing-function"]).toBe("var(--motion-ease-in-out)");
    }
  });

  it("50.8 the reduced-motion block sets animation none !important on the three pseudo-elements", () => {
    for (const selector of VT) {
      const rule = rules.find(
        (r) =>
          r.selector === selector && r.context.join() === "@media (prefers-reduced-motion: reduce)",
      );
      expect(rule?.declarations.animation).toBe("none !important");
    }
  });

  it("53.4 the rules the group adds hold no literal duration, easing or colour", () => {
    const own = added.filter((r) => r.selector !== ":root");
    expect(own.length).toBeGreaterThan(0);
    for (const rule of own) {
      for (const [property, value] of Object.entries(rule.declarations)) {
        if (property === "animation" && value === "none !important") continue;
        const literal = value.replace(/var\(--[\w-]+\)/g, "");
        expect(literal, `${rule.selector} ${property}`).not.toMatch(/\d+(\.\d+)?m?s\b/);
        expect(literal, `${rule.selector} ${property}`).not.toMatch(
          /cubic-bezier|ease|linear|steps\(/,
        );
        expect(literal, `${rule.selector} ${property}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
      }
    }
  });

  it("53.4 no class name matching /anim|transition/i appears in the rules the group adds", () => {
    for (const rule of added) expect(rule.selector).not.toMatch(/\.[\w-]*(anim|transition)/i);
  });

  it("50.3 no rule gives an element a view-transition-name", () => {
    expect(motion).not.toMatch(/view-transition-name/);
  });
});
