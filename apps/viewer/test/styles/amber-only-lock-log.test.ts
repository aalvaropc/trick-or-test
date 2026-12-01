import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR_TOKENS, LIT_EYE_COLOR, SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { creature } from "../../src/bestiary/creature.js";
import { listFiles, parseRules, readStyleSheets, srcRoot } from "./css-source.js";

const rules = Object.values(readStyleSheets()).flatMap((css) => parseRules(css));
const rulesFor = (selector: string) => rules.filter((rule) => rule.selector === selector);
const declarationsOf = (selector: string): Record<string, string>[] =>
  rulesFor(selector).map((rule) => rule.declarations);

const stripTsComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const SEED = "oath-4.3-threshold-before-coupon";
const MUTANT = {
  file: "src/cart.ts",
  location: { start: { line: 12 } },
  original: ">=",
  replacement: ">",
};

describe("amber marks the Lock_Log only", () => {
  it("9.1 the TypeScript colour table keeps its amber entry and no other TypeScript line reads it", () => {
    const readers: string[] = [];
    let entries = 0;
    for (const name of listFiles(srcRoot).filter((f) => /\.tsx?$/.test(f))) {
      const lines = stripTsComments(readFileSync(join(srcRoot, name), "utf8")).split("\n");
      lines.forEach((line, index) => {
        if (!/amber/i.test(line)) return;
        if (
          name === join("bestiary", "creature.config.ts") &&
          /^\s*amber: "#F2B544",\s*$/.test(line)
        ) {
          entries += 1;
          return;
        }
        readers.push(`${name}:${index + 1}`);
      });
    }
    expect(entries).toBe(1);
    expect(readers).toEqual([]);
  });

  it("9.1 in the style sheets under src/styles var(--amber) appears only in rules whose selector starts with .hunt__blocked", () => {
    const sheets = readStyleSheets();
    const outside: string[] = [];
    let inside = 0;
    for (const [name, css] of Object.entries(sheets)) {
      for (const rule of parseRules(css)) {
        for (const [property, value] of Object.entries(rule.declarations)) {
          if (!value.includes("--amber") || name === "tokens.css") continue;
          if (rule.selector.startsWith(".hunt__blocked")) inside += 1;
          else outside.push(`${name} ${rule.selector} ${property}`);
        }
      }
    }
    expect(inside).toBeGreaterThan(0);
    expect(outside).toEqual([]);
  });

  it("9.2 LIT_EYE_COLOR is the ember token", () => {
    expect(LIT_EYE_COLOR).toBe(COLOR_TOKENS.ember);
    expect(LIT_EYE_COLOR).toBe("#E5484D");
  });

  it("9.2 the closed-eye survivor holds no LIT_EYE_COLOR, and each open-eye eye fill of a survivor is LIT_EYE_COLOR", () => {
    for (const species of SPECIES_LIST) {
      const closed = creature(species, SEED, "survivor", MUTANT, undefined, {
        closedEyeSurvivor: true,
      });
      expect(closed, species).not.toContain(LIT_EYE_COLOR);
      const open = creature(species, SEED, "survivor", MUTANT);
      const fills = [...open.matchAll(/<circle data-kind="eye"[^>]*fill="([^"]*)"/g)].map(
        (m) => m[1],
      );
      expect(fills.length, species).toBeGreaterThan(0);
      for (const fill of fills) expect(fill, species).toBe(LIT_EYE_COLOR);
    }
  });

  it("9.3 a plain link at rest is bone and underlined by text-decoration-line on the a element itself, and on hover its underline is 2px thick through text-decoration-thickness with no colour change and no text-decoration shorthand", () => {
    const rest = declarationsOf("a");
    expect(rest).toHaveLength(1);
    expect(rest[0]?.color).toBe("var(--bone)");
    expect(rest[0]?.["text-decoration-line"]).toBe("underline");
    expect(rest[0]).not.toHaveProperty("text-decoration");
    const hover = declarationsOf("a:hover");
    expect(hover).toHaveLength(1);
    expect(hover[0]?.["text-decoration-thickness"]).toBe("2px");
    expect(hover[0]).not.toHaveProperty("color");
    expect(hover[0]).not.toHaveProperty("text-decoration");
  });

  it("9.3 a .button link has no underline at rest or on hover", () => {
    const rest = declarationsOf(".button");
    expect(rest.some((d) => d["text-decoration"] === "none")).toBe(true);
    const hovered = rules.filter((rule) => /^\.button[^ ]*:hover$/.test(rule.selector));
    for (const rule of hovered) {
      const line =
        rule.declarations["text-decoration-line"] ?? rule.declarations["text-decoration"];
      expect(line === undefined || line === "none", rule.selector).toBe(true);
    }
  });

  it("9.4 the focus ring is bone and keeps its width", () => {
    const ring = declarationsOf(":focus-visible");
    expect(ring).toHaveLength(1);
    expect(ring[0]?.outline).toBe("2px solid var(--bone)");
    expect(ring[0]?.["outline-offset"]).toBe("2px");
  });

  it("9.5 the dragging drop zone border is bone and the resting border is unchanged", () => {
    const dragging = declarationsOf('.drop-zone[data-dragging="true"]');
    expect(dragging).toHaveLength(1);
    expect(dragging[0]?.["border-color"]).toBe("var(--bone)");
    expect(declarationsOf(".drop-zone")[0]?.border).toBe("1px dashed var(--mist)");
  });

  it("9.6 the unrecognised seal is bone and other seal statuses are unchanged", () => {
    expect(declarationsOf('.seal[data-seal="unrecognised"]')[0]?.["border-color"]).toBe(
      "var(--bone)",
    );
    expect(declarationsOf('.seal[data-seal="closed"]')[0]?.["border-color"]).toBe(
      "var(--verdigris)",
    );
    expect(declarationsOf('.seal[data-seal="cracked"]')[0]?.["border-color"]).toBe("var(--ember)");
    expect(declarationsOf(".seal")[0]?.border).toBe("1px solid var(--mist)");
    const source = stripTsComments(
      readFileSync(join(srcRoot, "screens", "verdict", "SealGrid.tsx"), "utf8"),
    );
    const table = /const COLOUR = \{([\s\S]*?)\} as const;/.exec(source)?.[1] ?? "";
    const entries = Object.fromEntries(
      [...table.matchAll(/(\w+):\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]),
    );
    expect(entries).toEqual({
      closed: "var(--verdigris)",
      cracked: "var(--ember)",
      empty: "var(--mist)",
      skipped: "var(--mist)",
      unrecognised: "var(--bone)",
    });
  });

  it("9.7 the Plain_View header hover is bone and underlined", () => {
    const hover = declarationsOf(".table-scroll th button:hover");
    expect(hover).toHaveLength(1);
    expect(hover[0]?.color).toBe("var(--bone)");
    expect(hover[0]?.["text-decoration"]).toBe("underline");
  });

  it("10.5 the values in tokens.css are unchanged", () => {
    const tokens = Object.fromEntries(
      Object.entries(
        parseRules(readStyleSheets()["tokens.css"] ?? "").find((r) => r.selector === ":root")
          ?.declarations ?? {},
      ).filter(([name]) =>
        [
          "--ink",
          "--bone",
          "--amber",
          "--verdigris",
          "--mist",
          "--ember",
          "--rule",
          "--panel",
          "--plate",
          "--bone-dim",
          "--ghost",
        ].includes(name),
      ),
    );
    expect(tokens).toEqual({
      "--ink": "#0c0e12",
      "--bone": "#e9e2d0",
      "--amber": "#f2b544",
      "--verdigris": "#4cc38a",
      "--mist": "#7a8699",
      "--ember": "#e5484d",
      "--rule": "#2a2f38",
      "--panel": "#14161c",
      "--plate": "#101218",
      "--bone-dim": "#b9b3a6",
      "--ghost": "#a9b2c0",
    });
  });
});
