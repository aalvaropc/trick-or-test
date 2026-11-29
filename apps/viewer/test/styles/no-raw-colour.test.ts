import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, srcRoot } from "./css-source.js";

/** The colour names of CSS Color Module Level 4 (`transparent` and `currentColor` are allowed and not listed). */
const NAMED_COLOURS: readonly string[] = [
  "aliceblue",
  "antiquewhite",
  "aqua",
  "aquamarine",
  "azure",
  "beige",
  "bisque",
  "black",
  "blanchedalmond",
  "blue",
  "blueviolet",
  "brown",
  "burlywood",
  "cadetblue",
  "chartreuse",
  "chocolate",
  "coral",
  "cornflowerblue",
  "cornsilk",
  "crimson",
  "cyan",
  "darkblue",
  "darkcyan",
  "darkgoldenrod",
  "darkgray",
  "darkgreen",
  "darkgrey",
  "darkkhaki",
  "darkmagenta",
  "darkolivegreen",
  "darkorange",
  "darkorchid",
  "darkred",
  "darksalmon",
  "darkseagreen",
  "darkslateblue",
  "darkslategray",
  "darkslategrey",
  "darkturquoise",
  "darkviolet",
  "deeppink",
  "deepskyblue",
  "dimgray",
  "dimgrey",
  "dodgerblue",
  "firebrick",
  "floralwhite",
  "forestgreen",
  "fuchsia",
  "gainsboro",
  "ghostwhite",
  "gold",
  "goldenrod",
  "gray",
  "green",
  "greenyellow",
  "grey",
  "honeydew",
  "hotpink",
  "indianred",
  "indigo",
  "ivory",
  "khaki",
  "lavender",
  "lavenderblush",
  "lawngreen",
  "lemonchiffon",
  "lightblue",
  "lightcoral",
  "lightcyan",
  "lightgoldenrodyellow",
  "lightgray",
  "lightgreen",
  "lightgrey",
  "lightpink",
  "lightsalmon",
  "lightseagreen",
  "lightskyblue",
  "lightslategray",
  "lightslategrey",
  "lightsteelblue",
  "lightyellow",
  "lime",
  "limegreen",
  "linen",
  "magenta",
  "maroon",
  "mediumaquamarine",
  "mediumblue",
  "mediumorchid",
  "mediumpurple",
  "mediumseagreen",
  "mediumslateblue",
  "mediumspringgreen",
  "mediumturquoise",
  "mediumvioletred",
  "midnightblue",
  "mintcream",
  "mistyrose",
  "moccasin",
  "navajowhite",
  "navy",
  "oldlace",
  "olive",
  "olivedrab",
  "orange",
  "orangered",
  "orchid",
  "palegoldenrod",
  "palegreen",
  "paleturquoise",
  "palevioletred",
  "papayawhip",
  "peachpuff",
  "peru",
  "pink",
  "plum",
  "powderblue",
  "purple",
  "rebeccapurple",
  "red",
  "rosybrown",
  "royalblue",
  "saddlebrown",
  "salmon",
  "sandybrown",
  "seagreen",
  "seashell",
  "sienna",
  "silver",
  "skyblue",
  "slateblue",
  "slategray",
  "slategrey",
  "snow",
  "springgreen",
  "steelblue",
  "tan",
  "teal",
  "thistle",
  "tomato",
  "turquoise",
  "violet",
  "wheat",
  "white",
  "whitesmoke",
  "yellow",
  "yellowgreen",
];

const NAMED_SET: ReadonlySet<string> = new Set(NAMED_COLOURS);

const HEX = /(?<![\w&])#[0-9A-Fa-f]{3,8}\b/g;
const COLOUR_FUNCTION = /(?<![\w.$-])(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/gi;
const TOKENS_DECLARATION = /export const COLOR_TOKENS\b[^=]*=\s*\{/g;
const TOKENS_SPAN = /^\{\s*(?:[a-z]+:\s*"#[0-9A-Fa-f]{6}",?\s*){6}\}$/;
const CONFIG_FILE = "bestiary/creature.config.ts";
const TOKENS_FILE = "styles/tokens.css";

/** Replaces every match with spaces of the same length, keeping newlines, so offsets and lines stay right. */
function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (m) => m.replace(/[^\n]/g, " "));
}

/** Blanks the `COLOR_TOKENS` object of `creature.config.ts`; fails when it moved or changed shape. */
function blankColourTokens(text: string): string {
  const found = [...text.matchAll(TOKENS_DECLARATION)];
  if (found.length !== 1) {
    throw new Error(
      `the exempt COLOR_TOKENS object moved: expected one declaration in ${CONFIG_FILE}, found ${found.length}`,
    );
  }
  const [match] = found;
  const start = (match?.index ?? 0) + (match?.[0].length ?? 0) - 1;
  let depth = 0;
  let end = -1;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === "{") depth += 1;
    if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const span = end === -1 ? "" : text.slice(start, end + 1);
  if (!TOKENS_SPAN.test(span)) {
    throw new Error(
      `the exempt COLOR_TOKENS object in ${CONFIG_FILE} must hold exactly six name and #rrggbb entries`,
    );
  }
  return text.slice(0, start) + span.replace(/[^\n]/g, " ") + text.slice(end + 1);
}

const lineOf = (text: string, index: number): number => text.slice(0, index).split("\n").length;

function wordsOf(value: string): { word: string; offset: number }[] {
  const words: { word: string; offset: number }[] = [];
  for (const m of value.matchAll(/(?<![\w#.$-])[A-Za-z]+(?![\w-])/g)) {
    words.push({ word: m[0].toLowerCase(), offset: m.index });
  }
  return words;
}

/** Named colours in the declaration values of a style sheet. */
function namedInCss(css: string): { index: number; text: string }[] {
  let clean = blank(css, /\/\*[\s\S]*?\*\//g);
  clean = blank(clean, /"[^"\n]*"|'[^'\n]*'/g);
  clean = blank(clean, /url\([^)]*\)/gi);
  const out: { index: number; text: string }[] = [];
  for (const decl of clean.matchAll(/(?<![\w-])[\w-]+\s*:([^;{}]*)/g)) {
    const value = decl[1] ?? "";
    const valueStart = decl.index + decl[0].length - value.length;
    for (const { word, offset } of wordsOf(value)) {
      if (NAMED_SET.has(word)) out.push({ index: valueStart + offset, text: word });
    }
  }
  return out;
}

const STYLE_PROPERTY =
  "(?:[A-Za-z]*Color|[\\w-]*-color|color|background|border|outline|fill|stroke|boxShadow|textDecoration)";
const STYLE_LITERAL = new RegExp(
  `(?<![\\w-])["']?${STYLE_PROPERTY}["']?\\s*:\\s*(["'\`])((?:(?!\\1)[^\\n])*)\\1`,
  "g",
);
const PAINT_ATTRIBUTE =
  /(?<![\w-])(?:fill|stroke|stop-color|flood-color|lighting-color)\s*=\s*(?:\{\s*)?(["'])([^"'\n]*)\1/g;

/** Named colours in a string on the right of a style property, or in an SVG paint attribute. */
function namedInScript(source: string): { index: number; text: string }[] {
  let clean = blank(source, /\/\*[\s\S]*?\*\//g);
  clean = blank(clean, /(?<=^|\s)\/\/[^\n]*/g);
  const out: { index: number; text: string }[] = [];
  for (const m of clean.matchAll(STYLE_LITERAL)) {
    const value = m[2] ?? "";
    const valueStart = m.index + m[0].indexOf(value, m[0].indexOf(":"));
    const plain = blank(value, /\$\{[^}]*\}/g);
    for (const { word, offset } of wordsOf(plain)) {
      if (NAMED_SET.has(word)) out.push({ index: valueStart + offset, text: word });
    }
  }
  for (const m of clean.matchAll(PAINT_ATTRIBUTE)) {
    const value = m[2] ?? "";
    const valueStart = m.index + m[0].lastIndexOf(value);
    const plain = blank(value, /\$\{[^}]*\}/g);
    for (const { word, offset } of wordsOf(plain)) {
      if (NAMED_SET.has(word)) out.push({ index: valueStart + offset, text: word });
    }
  }
  return out;
}

/**
 * Every colour literal in one source file, as `file:line: literal`.
 * `fileName` is relative to `src/`. The COLOR_TOKENS object of `creature.config.ts` is
 * blanked first; the caller skips `styles/tokens.css`.
 */
function findColourLiterals(fileName: string, text: string): string[] {
  const source = fileName === CONFIG_FILE ? blankColourTokens(text) : text;
  const hits: { index: number; text: string }[] = [];
  for (const m of source.matchAll(HEX)) hits.push({ index: m.index, text: m[0] });
  for (const m of source.matchAll(COLOUR_FUNCTION)) hits.push({ index: m.index, text: m[0] });
  hits.push(...(fileName.endsWith(".css") ? namedInCss(source) : namedInScript(source)));
  return hits
    .sort((a, b) => a.index - b.index)
    .map((h) => `${fileName}:${lineOf(source, h.index)}: ${h.text}`);
}

const CONFIG_SAMPLE = `export const COLOR_TOKENS = {
  ink: "#0C0E12",
  bone: "#E9E2D0",
  amber: "#F2B544",
  verdigris: "#4CC38A",
  mist: "#7A8699",
  ember: "#E5484D",
} as const;
`;

describe("no raw colour", () => {
  const files = listFiles(srcRoot)
    .filter((f) => /\.(css|ts|tsx)$/.test(f))
    .filter((f) => f !== TOKENS_FILE);

  it("16.11 no source under src has a colour literal outside the tokens (B4)", () => {
    const found = files.flatMap((f) =>
      findColourLiterals(f, readFileSync(join(srcRoot, f), "utf8")),
    );
    expect(found).toEqual([]);
  });

  it("16.11 the scan reads the config file and the style sheets, and skips only the tokens file (B4)", () => {
    expect(files).toContain(CONFIG_FILE);
    expect(files.some((f) => f.endsWith(".css"))).toBe(true);
    expect(files).not.toContain(TOKENS_FILE);
  });

  it("16.11 the committed COLOR_TOKENS object passes both guards (B4)", () => {
    const config = readFileSync(join(srcRoot, CONFIG_FILE), "utf8");
    expect(() => blankColourTokens(config)).not.toThrow();
  });

  it("16.11 the colour name list holds the 148 names of CSS Color Module Level 4 (B4)", () => {
    expect(NAMED_COLOURS).toHaveLength(148);
    expect(NAMED_SET.size).toBe(148);
  });

  it("16.11 a hexadecimal colour in a style sheet is reported (B4)", () => {
    expect(findColourLiterals("a.css", ".x { color: #ff00ff; }")).toEqual(["a.css:1: #ff00ff"]);
  });

  it("16.11 a named colour in a declaration value is reported (B4)", () => {
    expect(findColourLiterals("a.css", ".x { color: red; }")).toEqual(["a.css:1: red"]);
  });

  it("16.11 a named colour in an SVG paint attribute is reported (B4)", () => {
    expect(findColourLiterals("A.tsx", '<path fill="red" />')).toEqual(["A.tsx:1: red"]);
  });

  it("16.11 a colour function in a style string is reported (B4)", () => {
    expect(findColourLiterals("a.ts", "const s = { color: 'rgb(0 0 0)' };")).toEqual([
      "a.ts:1: rgb(",
    ]);
  });

  it("16.11 a named colour in a style property string is reported (B4)", () => {
    expect(findColourLiterals("a.ts", 'const s = { backgroundColor: "tomato" };')).toEqual([
      "a.ts:1: tomato",
    ]);
  });

  it("16.11 a named colour in SVG markup inside a string is reported (B4)", () => {
    expect(findColourLiterals("a.ts", 'const s = `<rect stroke="navy"/>`;')).toEqual([
      "a.ts:1: navy",
    ]);
  });

  it("16.11 a variable, transparent, currentColor and inherit are not reported (B4)", () => {
    const css =
      ".x { color: var(--bone); background: transparent; border-color: currentColor; fill: inherit; }";
    expect(findColourLiterals("a.css", css)).toEqual([]);
  });

  it("16.11 a colour word in a sentence, a comment or an aria-label is not reported (B4)", () => {
    const tsx = [
      "// the red one is a survivor",
      'export const A = () => <p aria-label="red state">All tests are green</p>;',
    ].join("\n");
    expect(findColourLiterals("A.tsx", tsx)).toEqual([]);
  });

  it("16.11 a route and a character entity are not reported as hexadecimal (B4)", () => {
    expect(findColourLiterals("A.tsx", '<a href="#/plain">Plain view</a> &#39;')).toEqual([]);
  });

  it("16.11 a colour name in a CSS comment, string or url is not reported (B4)", () => {
    const css = '/* red */ .x::after { content: "red"; background: url(img/tan.png); }';
    expect(findColourLiterals("a.css", css)).toEqual([]);
  });

  it("16.11 a reported literal carries its line number (B4)", () => {
    expect(findColourLiterals("a.css", ".x {\n  color: red;\n}")).toEqual(["a.css:2: red"]);
  });

  it("16.11 the COLOR_TOKENS object of the config file is exempt (B4)", () => {
    expect(findColourLiterals(CONFIG_FILE, CONFIG_SAMPLE)).toEqual([]);
  });

  it("16.11 a literal next to the exempt object is still reported, on the right line (B4)", () => {
    expect(findColourLiterals(CONFIG_FILE, `${CONFIG_SAMPLE}const x = "#abcdef";`)).toEqual([
      `${CONFIG_FILE}:9: #abcdef`,
    ]);
  });

  it("16.11 a config with two COLOR_TOKENS declarations fails the guard (B4)", () => {
    expect(() => findColourLiterals(CONFIG_FILE, CONFIG_SAMPLE + CONFIG_SAMPLE)).toThrow(
      /COLOR_TOKENS object moved/,
    );
  });

  it("16.11 a config without a COLOR_TOKENS declaration fails the guard (B4)", () => {
    expect(() => findColourLiterals(CONFIG_FILE, "export const X = {};")).toThrow(
      /COLOR_TOKENS object moved/,
    );
  });

  it("16.11 a config with a seventh COLOR_TOKENS entry fails the guard (B4)", () => {
    const seven = CONFIG_SAMPLE.replace("} as const", '  extra: "#112233",\n} as const');
    expect(() => findColourLiterals(CONFIG_FILE, seven)).toThrow(/exactly six/);
  });

  it("16.11 a config with a non-hexadecimal COLOR_TOKENS entry fails the guard (B4)", () => {
    const named = CONFIG_SAMPLE.replace('"#E5484D"', '"red"');
    expect(() => findColourLiterals(CONFIG_FILE, named)).toThrow(/exactly six/);
  });

  it("16.11 only the config file is subject to the COLOR_TOKENS exemption (B4)", () => {
    expect(findColourLiterals("other.ts", CONFIG_SAMPLE)).toHaveLength(6);
  });
});
