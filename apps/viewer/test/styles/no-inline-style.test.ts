import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { inlineStyleUses, listFiles, srcRoot } from "./css-source.js";

describe("no inline style", () => {
  it("bestiary-viewer 13.24 no .tsx under src holds a style attribute", () => {
    const files = listFiles(srcRoot).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    const uses = files.flatMap((f) => inlineStyleUses(f, readFileSync(join(srcRoot, f), "utf8")));
    expect(uses.map((u) => `${u.file}:${u.line}`)).toEqual([]);
  });

  it("bestiary-viewer 13.24 the scanner flags an unmarked style", () => {
    const bad = inlineStyleUses("a.tsx", '<p style={{ color: "red" }} />');
    expect(bad.map((u) => u.marked)).toEqual([false]);
  });

  it("bestiary-viewer 13.24 the scanner accepts a marked style", () => {
    const good = inlineStyleUses(
      "a.tsx",
      "{/* runtime-style: width is computed */}\n<p style={{ width }} />",
    );
    expect(good.map((u) => u.marked)).toEqual([true]);
  });
});
