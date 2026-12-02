import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const motion = readStyleSheets()["motion.css"] ?? "";
const rules = parseRules(motion);
const rule = rules.find((r) => r.selector === ".replay .creature--appear svg");
const keyframes = rules.filter((r) => r.context.join() === "@keyframes creature-appear");

describe("creature appear styles", () => {
  it("51.1 the rule .replay .creature--appear svg reads the appear duration and the ease-out easing", () => {
    expect(rule).toBeDefined();
    const animation = rule?.declarations.animation ?? "";
    expect(animation).toContain("creature-appear");
    expect(animation).toContain("var(--motion-appear)");
    expect(animation).toContain("var(--motion-ease-out)");
    expect(animation).toMatch(/\b1\b/);
    expect(animation).toMatch(/\bboth\b/);
  });

  it("51.1 the rule writes no literal duration, easing or colour", () => {
    const literal = (rule?.declarations.animation ?? "")
      .replace(/var\(--[\w-]+\)/g, "")
      .replace("creature-appear", "");
    expect(literal).not.toMatch(/\d+(\.\d+)?m?s\b/);
    expect(literal).not.toMatch(/cubic-bezier|ease|linear|steps\(/);
    expect(literal).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
  });

  it("51.1 the keyframe starts at opacity 0 and the rise token and ends at opacity 1", () => {
    const from = keyframes.find((r) => r.selector === "from");
    const to = keyframes.find((r) => r.selector === "to");
    expect(from?.declarations.opacity).toBe("0");
    expect(from?.declarations.transform).toBe("translateY(var(--motion-rise))");
    expect(to?.declarations.opacity).toBe("1");
    expect(to?.declarations.transform).toBe("none");
  });

  it("51.4 the keyframe changes only opacity and transform", () => {
    expect(keyframes.length).toBe(2);
    for (const frame of keyframes) {
      expect(Object.keys(frame.declarations).sort()).toEqual(["opacity", "transform"]);
    }
  });

  it("51.1 the keyframe writes no literal length, duration or easing", () => {
    for (const frame of keyframes) {
      for (const value of Object.values(frame.declarations)) {
        const literal = value.replace(/var\(--[\w-]+\)/g, "");
        expect(literal).not.toMatch(/\d+(\.\d+)?(px|ms|s|rem|em)\b/);
      }
    }
  });

  it("51.6 the reduced-motion block still forces animation none on everything", () => {
    const forced = rules.find(
      (r) => r.selector === "*" && r.context.join() === "@media (prefers-reduced-motion: reduce)",
    );
    expect(forced?.declarations.animation).toBe("none !important");
  });
});
