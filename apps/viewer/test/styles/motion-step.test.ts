import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const sheets = readStyleSheets();
const motion = parseRules(sheets["motion.css"] ?? "");
const screens = parseRules(sheets["screens.css"] ?? "");

const flat = (value: string | undefined): string => (value ?? "").replace(/\s+/g, " ");
const frames = (name: string) => motion.filter((r) => r.context.join() === `@keyframes ${name}`);
const rule = (selector: string) =>
  motion.find((r) => r.selector === selector && r.context.length === 0);

const KEYFRAMES = ["wake-out", "wake-in", "decay-out", "decay-in"] as const;

const RULES: Record<string, { selector: string; keyframe: string; easing: string }> = {
  "wake-out": {
    selector: '.replay .creature--wake-out path[data-kind="eye"]',
    keyframe: "wake-out",
    easing: "var(--motion-ease-in-out)",
  },
  "wake-in": {
    selector: ".replay .creature--wake-in svg",
    keyframe: "wake-in",
    easing: "var(--motion-ease-out)",
  },
  "decay-out eyes": {
    selector: ".replay .creature--decay-out circle",
    keyframe: "decay-out",
    easing: "var(--motion-ease-in-out)",
  },
  "decay-out svg": {
    selector: ".replay .creature--decay-out svg",
    keyframe: "decay-out",
    easing: "var(--motion-ease-in-out)",
  },
  "decay-in": {
    selector: ".replay .creature--decay-in svg",
    keyframe: "decay-in",
    easing: "var(--motion-ease-in-out)",
  },
};

describe("Step motion styles", () => {
  it("52.1 52.2 each Step rule reads the step duration and its easing token, once, with fill both", () => {
    for (const [name, expected] of Object.entries(RULES)) {
      const animation = flat(rule(expected.selector)?.declarations.animation);
      expect(animation, name).toContain(`${expected.keyframe} `);
      expect(animation, name).toContain("var(--motion-step)");
      expect(animation, name).toContain(expected.easing);
      expect(animation, name).toMatch(/ 1 both$/);
    }
  });

  it("52.1 52.2 the rules write no literal duration, easing or colour", () => {
    for (const [name, expected] of Object.entries(RULES)) {
      const literal = flat(rule(expected.selector)?.declarations.animation)
        .replace(/var\(--[\w-]+\)/g, "")
        .replace(expected.keyframe, "")
        .replace(/calc\(\s*\*\s*[\d.]+\s*\)/g, "");
      expect(literal, name).not.toMatch(/\d+(\.\d+)?m?s\b/);
      expect(literal, name).not.toMatch(/cubic-bezier|ease|linear|steps\(/);
      expect(literal, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
    }
  });

  it("52.3 the four keyframes exist and change only opacity and transform", () => {
    for (const name of KEYFRAMES) {
      const own = frames(name);
      expect(own.length, name).toBeGreaterThan(0);
      for (const frame of own) {
        for (const property of Object.keys(frame.declarations)) {
          expect(["opacity", "transform"], `${name} ${property}`).toContain(property);
        }
      }
    }
  });

  it("52.1 the only transform of the four keyframes is the lift of the lids by --motion-rise", () => {
    const transforms = KEYFRAMES.flatMap((name) =>
      frames(name).flatMap((f) =>
        f.declarations.transform ? [[name, f.declarations.transform]] : [],
      ),
    );
    expect(transforms.length).toBeGreaterThan(0);
    for (const [name, value] of transforms) {
      expect(name).toBe("wake-out");
      expect(["none", "translateY(calc(var(--motion-rise) * -1))"]).toContain(value);
    }
  });

  it("52.3 no keyframe or Step rule scales or moves the svg", () => {
    const text = KEYFRAMES.flatMap((name) => frames(name)).map((f) =>
      JSON.stringify(f.declarations),
    );
    for (const expected of Object.values(RULES)) {
      text.push(JSON.stringify(rule(expected.selector)?.declarations));
    }
    expect(text.join()).not.toMatch(/scale/);
    expect(text.join()).not.toMatch(/translateX|rotate|skew|matrix/);
  });

  it("52.1 52.2 the keyframes write no literal length, duration or colour", () => {
    for (const name of KEYFRAMES) {
      for (const frame of frames(name)) {
        for (const value of Object.values(frame.declarations)) {
          const literal = value.replace(/var\(--[\w-]+\)/g, "");
          expect(literal, name).not.toMatch(/\d+(\.\d+)?(px|ms|s|rem|em)\b/);
          expect(literal, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
        }
      }
    }
  });

  it("52.10 the longest Step duration is the 540 ms token, under the limit of 600 ms", () => {
    const token = motion.find((r) => r.selector === ":root")?.declarations["--motion-step"];
    expect(token).toBe("540ms");
  });

  it("52.3 the eyes go out over 35 percent and the living drawing fades after them", () => {
    expect(flat(rule(RULES["decay-out eyes"]?.selector ?? "")?.declarations.animation)).toContain(
      "calc(var(--motion-step) * 0.35)",
    );
    const svg = flat(rule(RULES["decay-out svg"]?.selector ?? "")?.declarations.animation);
    expect(svg).toContain("calc(var(--motion-step) * 0.65)");
    expect(svg).toMatch(/calc\(var\(--motion-step\) \* 0\.35\) 1 both$/);
  });

  it("52.5 the plate puts both creatures in one grid cell", () => {
    const inner = screens.find(
      (r) => r.selector === ".replay__plate-inner" && r.context.length === 0,
    );
    const creature = screens.find(
      (r) => r.selector === ".replay__plate-inner .creature" && r.context.length === 0,
    );
    expect(inner?.declarations.display).toBe("grid");
    expect(creature?.declarations["grid-area"]).toBe("1 / 1");
  });

  it("52.5 the Outgoing wrapper takes no box, so both creatures keep the same box rules", () => {
    const wrapper = screens.find((r) => r.selector === ".replay__plate-outgoing");
    expect(wrapper?.declarations.display).toBe("contents");
  });

  it("52.1 52.2 each Step rule has a specificity above the base rule .replay *", () => {
    for (const [name, expected] of Object.entries(RULES)) {
      expect(expected.selector.startsWith(".replay "), name).toBe(true);
      expect(expected.selector.split(" ").length, name).toBeGreaterThanOrEqual(3);
    }
  });
});
