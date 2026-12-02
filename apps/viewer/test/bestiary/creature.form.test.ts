import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const BONE = "#E9E2D0";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

function parse(svg: string): Document {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc;
}

describe("creature form", () => {
  it("40.5 the title names species, state, file and line, and says unknown location when the file or the line is missing", () => {
    expect(creature("Two-Face", "s", "survivor", mutant, 320)).toContain(
      "<title>Two-Face, survivor: src/a.ts:3</title>",
    );
    expect(creature("Two-Face", "s", "killed", { file: "src/a.ts" }, 320)).toContain(
      "<title>Two-Face, killed: unknown location</title>",
    );
    expect(creature("Two-Face", "s", "ghost", { location: { start: { line: 3 } } }, 320)).toContain(
      "<title>Two-Face, ghost: unknown location</title>",
    );
  });

  it("40.5 the title escapes the file name", () => {
    const svg = creature(
      "Two-Face",
      "s",
      "survivor",
      { file: "a<b&c.ts", location: { start: { line: 1 } } },
      320,
    );
    expect(svg).toContain("<title>Two-Face, survivor: a&lt;b&amp;c.ts:1</title>");
    expect(parse(svg).querySelector("title")?.textContent).toBe("Two-Face, survivor: a<b&c.ts:1");
  });

  it("40.5 the root holds xmlns, role img and the viewBox 0 0 200 200 and no opacity", () => {
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      const svg = creature("Two-Face", "s", state, mutant, 320);
      expect(
        svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 200 200">'),
      ).toBe(true);
      expect(svg).not.toContain("opacity");
    }
  });

  it("40.4 the glyph is the last text, with data-glyph first, the places of the design, font-size 14 and the fill of its state", () => {
    const fills = {
      survivor: BONE,
      killed: BONE,
      "in-the-dark": "#0C0E12",
      ghost: "#7A8699",
    } as const;
    for (const [state, fill] of Object.entries(fills) as Array<[keyof typeof fills, string]>) {
      const svg = creature("Two-Face", "s", state, mutant, 320);
      expect(svg.endsWith("</text></svg>")).toBe(true);
      expect(svg).toContain(
        `<text data-glyph="true" x="126" y="120" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="14" fill="${fill}" stroke="none">||</text>`,
      );
      expect(parse(svg).getElementsByTagName("text")).toHaveLength(1);
    }
  });

  it("40.4 the glyph is drawn only on a plate", () => {
    expect(creature("Two-Face", "s", "survivor", mutant, 199)).not.toContain("<text");
    expect(creature("Two-Face", "s", "survivor", mutant, 200)).toContain("<text");
  });

  it("40.6 one hatch pattern at one angle and one size for each of L and M", () => {
    const large = parse(creature("Two-Face", "s", "survivor", mutant, 320));
    expect(large.getElementsByTagName("pattern")).toHaveLength(1);
    const pl = large.getElementsByTagName("pattern")[0] as Element;
    expect(pl.getAttribute("patternTransform")).toBe("rotate(35)");
    expect(pl.getAttribute("patternUnits")).toBe("userSpaceOnUse");
    expect(pl.getAttribute("width")).toBe("7");
    expect(pl.getAttribute("height")).toBe("7");
    const medium = parse(creature("Two-Face", "s", "survivor", mutant, 96));
    expect(medium.getElementsByTagName("pattern")).toHaveLength(1);
    const pm = medium.getElementsByTagName("pattern")[0] as Element;
    expect(pm.getAttribute("patternTransform")).toBe("rotate(35)");
    expect(pm.getAttribute("width")).toBe("11");
    expect(pm.getAttribute("height")).toBe("11");
    expect(creature("Two-Face", "s", "survivor", mutant, 48)).not.toContain("<pattern");
  });

  it("40.9 only the elements title, defs, pattern, line, path, circle and text are drawn", () => {
    const allowed = new Set(["svg", "title", "defs", "pattern", "line", "path", "circle", "text"]);
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      for (const size of [320, 96, 48]) {
        for (const closed of [false, true]) {
          const svg = creature("Two-Face", "s", state, mutant, size, { closedEyeSurvivor: closed });
          for (const el of Array.from(parse(svg).getElementsByTagName("*"))) {
            expect(allowed.has(el.localName)).toBe(true);
          }
        }
      }
    }
  });
});

describe("Oathbreaker glyph", () => {
  it("40.4 the requirement glyph of the Oathbreaker is drawn at 92, 114 and the other Species ignore the requirement", () => {
    const svg = creature("Oathbreaker", "s", "survivor", { ...mutant, requirement: "7.4" }, 320);
    expect(svg).toContain(
      `<text data-glyph="true" x="92" y="114" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="14" fill="${BONE}" stroke="none">7.4</text>`,
    );
    expect(svg.endsWith("</text></svg>")).toBe(true);
    expect(creature("Two-Face", "s", "survivor", { ...mutant, requirement: "7.4" }, 320)).toBe(
      creature("Two-Face", "s", "survivor", mutant, 320),
    );
  });
});
