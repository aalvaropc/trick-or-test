import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { classNamesIn, listFiles, parseRules, readStyleSheets, srcRoot } from "./css-source.js";

/** The classes of the retired panel, strip, legend section, run bar and actions. */
const RETIRED =
  /^(who-killed|strays-strip|verdict__columns|verdict__seals|verdict__actions|run-bar|species-legend__)/;
const RETIRED_IN_SELECTOR =
  /\.(who-killed|strays-strip|verdict__columns|verdict__seals|verdict__actions|run-bar|species-legend__)[\w-]*/g;

describe("retired Verdict classes", () => {
  it("19.5 no class of the retired panel, strip, legend section, run bar or actions is used in a source or has a rule in a style sheet, except species-legend", () => {
    const used = listFiles(srcRoot)
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) =>
        classNamesIn(readFileSync(join(srcRoot, f), "utf8"))
          .filter((name) => RETIRED.test(name))
          .map((name) => `${f}: ${name}`),
      );
    expect(used).toEqual([]);

    const ruled = Object.entries(readStyleSheets()).flatMap(([sheet, css]) =>
      parseRules(css).flatMap((r) =>
        (r.selector.match(RETIRED_IN_SELECTOR) ?? []).map((name) => `${sheet}: ${name}`),
      ),
    );
    expect(ruled).toEqual([]);
  });

  it("19.5 the class species-legend keeps a rule as the drawing slot", () => {
    const selectors = Object.values(readStyleSheets()).flatMap((css) =>
      parseRules(css).map((r) => r.selector),
    );
    expect(selectors).toContain(".species-legend");
  });
});
