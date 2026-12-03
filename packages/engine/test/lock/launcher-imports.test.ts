import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SOURCE = readFileSync(
  fileURLToPath(new URL("../../launcher/lock-launch.mjs", import.meta.url)),
  "utf8",
);

/** The specifiers of the static `import … from "x"`, `import "x"` and `export … from "x"`. */
const staticSpecifiers = (text: string): string[] =>
  [
    ...text.matchAll(/^\s*import\s+(?:[^"'`;()]*?\s+from\s+)?["']([^"']+)["']/gm),
    ...text.matchAll(/^\s*export\s+[^"'`;()]*?\s+from\s+["']([^"']+)["']/gm),
  ].flatMap((m) => (m[1] === undefined ? [] : [m[1]]));

/** Every dynamic import call, as written. */
const dynamicImports = (text: string): string[] =>
  [...text.matchAll(/\bimport\s*\(([^)]*)\)/g)].map((m) => (m[1] ?? "").trim());

describe("the imports of the Launcher", () => {
  it("12.7 every static import is a node: built-in, and only node:fs, node:path and node:url", () => {
    const specifiers = staticSpecifiers(SOURCE);
    expect(specifiers.length).toBeGreaterThan(0);
    expect(specifiers.filter((s) => !s.startsWith("node:"))).toEqual([]);
    const allowed = ["node:fs", "node:path", "node:url"];
    expect(specifiers.filter((s) => !allowed.includes(s))).toEqual([]);
  });

  it("12.7 holds exactly one dynamic import, and it loads the Entry_Point named from the fixed list", () => {
    const calls = dynamicImports(SOURCE);
    expect(calls).toHaveLength(1);
    const [argument = ""] = calls;
    // The argument is a URL built from `../dist/hooks/<name>.js`, where <name> passed the list.
    expect(argument).not.toMatch(/["'`]/);
    expect(SOURCE).toMatch(/new URL\(`\.\.\/dist\/hooks\/\$\{name\}\.js`, import\.meta\.url\)/);
    const names = ["lock-pre-write", "lock-pre-shell", "lock-post", "lock-notice", "lock-stop"];
    for (const name of names) expect(SOURCE).toContain(`"${name}"`);
    expect(SOURCE).not.toContain("lock-refresh");
  });

  it("13.8 the scanners catch a static import that is not a node: built-in and a second dynamic import", () => {
    const planted = `${SOURCE}\nimport { z } from "zod";\nexport { y } from "./y.js";\nimport "./side.js";\nawait import("./other.js");\n`;
    expect(staticSpecifiers(planted)).toEqual(
      expect.arrayContaining(["zod", "./y.js", "./side.js", "node:fs"]),
    );
    expect(staticSpecifiers('export const f = () => "lock-post";\n')).toEqual([]);
    expect(dynamicImports(planted)).toHaveLength(2);
  });
});
