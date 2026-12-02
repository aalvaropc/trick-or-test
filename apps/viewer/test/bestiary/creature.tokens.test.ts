import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { COLOR_TOKENS } from "../../src/bestiary/creature.config.js";

const here = dirname(fileURLToPath(import.meta.url));
const bestiary = join(here, "..", "..", "src", "bestiary");
const steering = join(here, "..", "..", "..", "..", ".kiro", "steering", "bestiary.md");
const read = (name: string): string => readFileSync(join(bestiary, name), "utf8");
const TOKEN_VALUES = new Set<string>(Object.values(COLOR_TOKENS));
const HEX = /#[0-9A-Fa-f]{3,8}\b/g;

describe("Colour tokens of the drawing", () => {
  it("38.7 the colour tokens equal the values in bestiary.md", () => {
    const table: Record<string, string> = {};
    for (const [, name, value] of readFileSync(steering, "utf8").matchAll(
      /^\|\s*`--([a-z]+)`\s*\|\s*`(#[0-9A-Fa-f]{6})`/gm,
    )) {
      table[name as string] = value as string;
    }
    expect(table).toEqual({
      ink: "#0C0E12",
      bone: "#E9E2D0",
      amber: "#F2B544",
      verdigris: "#4CC38A",
      mist: "#7A8699",
      ember: "#E5484D",
    });
    expect({ ...COLOR_TOKENS }).toEqual(table);
  });

  it("42.3 every colour written in creature.config.ts and paint.ts is a token", () => {
    const config = read("creature.config.ts").match(HEX) ?? [];
    expect(config).toHaveLength(6);
    for (const name of ["creature.config.ts", "paint.ts"]) {
      const text = read(name);
      for (const value of text.match(HEX) ?? []) {
        expect(TOKEN_VALUES.has(value), `${name}: ${value}`).toBe(true);
      }
      expect(text, name).not.toMatch(/rgba?\(|hsla?\(/);
    }
  });

  it("42.3 no data file holds a colour", () => {
    const files = readdirSync(bestiary).filter((name) => /^drawing-.+\.ts$/.test(name));
    expect(files).toHaveLength(7);
    for (const name of files) {
      const text = read(name);
      expect(text, name).not.toMatch(HEX);
      expect(text, name).not.toMatch(/rgba?\(|hsla?\(|COLOR_TOKENS|LIT_EYE_COLOR/);
    }
  });
});
