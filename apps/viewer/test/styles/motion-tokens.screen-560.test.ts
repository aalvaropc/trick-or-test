import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets, stylesRoot } from "./css-source.js";

const sheets = readStyleSheets();
const motion = sheets["motion.css"] ?? "";
const rules = parseRules(motion);

const TOKENS: Record<string, string> = {
  "--motion-screen": "560ms",
  "--motion-screen-rise": "8px",
  "--motion-appear": "400ms",
  "--motion-step": "540ms",
  "--motion-rise": "6px",
  "--motion-ease-out": "cubic-bezier(0.2, 0, 0, 1)",
  "--motion-ease-in-out": "cubic-bezier(0.4, 0, 0.2, 1)",
};

const GROUP = "::view-transition-group(root)";
const OLD = "::view-transition-old(root)";
const NEW = "::view-transition-new(root)";
const VT = [GROUP, OLD, NEW];

const NO_PREFERENCE = "@media (prefers-reduced-motion: no-preference)";
const REDUCE = "@media (prefers-reduced-motion: reduce)";

const flat = (value: string | undefined): string => (value ?? "").replace(/\s+/g, " ").trim();
const inMedia = (selector: string, media: string) =>
  rules.find((r) => r.selector === selector && r.context.join() === media);
const frames = (name: string) => rules.filter((r) => r.context.join() === `@keyframes ${name}`);
const frame = (name: string, at: string) => frames(name).find((r) => r.selector === at);

const rootBlocks = rules.filter((r) => r.selector === ":root" && r.context.length === 0);
const added = rules.filter((r) => r.selector === ":root" || r.selector.includes("view-transition"));

describe("motion tokens and the change between screens", () => {
  it("50.1 the seven tokens sit in one :root block of motion.css with their values", () => {
    expect(rootBlocks).toHaveLength(1);
    for (const [name, value] of Object.entries(TOKENS)) {
      expect(rootBlocks[0]?.declarations[name], name).toBe(value);
    }
  });

  it("50.1 tokens.css declares no motion token", () => {
    const tokens = readFileSync(join(stylesRoot, "tokens.css"), "utf8");
    expect(tokens).not.toMatch(/--motion-/);
  });

  it("50.2 the root group takes the screen duration and the out easing", () => {
    const group = inMedia(GROUP, NO_PREFERENCE);
    expect(group?.declarations["animation-duration"]).toBe("var(--motion-screen)");
    expect(group?.declarations["animation-timing-function"]).toBe("var(--motion-ease-out)");
  });

  it("50.2 the old snapshot fades out and the new one fades in and rises, with the same duration and easing", () => {
    expect(flat(inMedia(OLD, NO_PREFERENCE)?.declarations.animation)).toBe(
      "screen-out var(--motion-screen) var(--motion-ease-out) both",
    );
    expect(flat(inMedia(NEW, NO_PREFERENCE)?.declarations.animation)).toBe(
      "screen-in var(--motion-screen) var(--motion-ease-out) both",
    );
  });

  it("50.2 both snapshots blend with plus-lighter, as the user agent cross-fade does", () => {
    for (const selector of [OLD, NEW]) {
      expect(inMedia(selector, NO_PREFERENCE)?.declarations["mix-blend-mode"], selector).toBe(
        "plus-lighter",
      );
    }
  });

  it("50.2 screen-out changes only the opacity, from 1 to 0", () => {
    expect(frame("screen-out", "from")?.declarations).toEqual({ opacity: "1" });
    expect(frame("screen-out", "to")?.declarations).toEqual({ opacity: "0" });
    expect(frames("screen-out")).toHaveLength(2);
  });

  it("50.2 50.3 screen-in fades in from below by --motion-screen-rise and ends in place", () => {
    expect(frame("screen-in", "from")?.declarations).toEqual({
      opacity: "0",
      transform: "translateY(var(--motion-screen-rise))",
    });
    expect(frame("screen-in", "to")?.declarations).toEqual({ opacity: "1", transform: "none" });
    expect(frames("screen-in")).toHaveLength(2);
  });

  it("50.3 the screen keyframes never scale, rotate or move sideways", () => {
    const text = [...frames("screen-out"), ...frames("screen-in")]
      .map((f) => JSON.stringify(f.declarations))
      .join();
    expect(text).not.toMatch(/scale|rotate|skew|matrix|translateX|translate\(/);
  });

  it("50.8 the reduced-motion block sets animation none !important on the three pseudo-elements", () => {
    for (const selector of VT) {
      expect(inMedia(selector, REDUCE)?.declarations.animation, selector).toBe("none !important");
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

  it("53.4 the screen keyframes write no literal length or duration", () => {
    for (const f of [...frames("screen-out"), ...frames("screen-in")]) {
      for (const value of Object.values(f.declarations)) {
        const literal = value.replace(/var\(--[\w-]+\)/g, "");
        expect(literal).not.toMatch(/\d+(\.\d+)?(px|ms|s|rem|em)\b/);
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
