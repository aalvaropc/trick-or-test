import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { classNamesIn, listFiles, parseRules, readStyleSheets, srcRoot } from "./css-source.js";

/** The classes of the old Specimen body. `specimen__plate`, `__section`, `__promise`, `__where` and `__breadcrumb` stay. */
const RETIRED_NAMES = [
  "specimen",
  "specimen__details",
  "specimen__change",
  "specimen__line",
  "specimen__mark",
  "specimen__witness",
  "specimen__card-title",
  "specimen__card--[\\w-]+",
  "specimen__card",
  "specimen__species",
  "specimen__state",
  "specimen__outcome",
  "specimen__criterion-id",
  "specimen__kill-class",
  "specimen__tests",
];
const alternatives = RETIRED_NAMES.join("|");
const RETIRED = new RegExp(`^(${alternatives})$`);
const RETIRED_IN_SELECTOR = new RegExp(`\\.(${alternatives})(?![\\w-])`, "g");

describe("retired Specimen classes", () => {
  it("28.5 no class of the old Specimen body is used in a source or has a rule in a style sheet", () => {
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

  it("28.4 the classes that stay keep a rule: plate, section, promise, where and breadcrumb", () => {
    const selectors = Object.values(readStyleSheets()).flatMap((css) =>
      parseRules(css).map((r) => r.selector),
    );
    for (const name of [
      ".specimen__plate",
      ".specimen__plate figcaption",
      ".specimen__section",
      ".specimen__section h2",
      ".specimen__promise",
      ".specimen__where",
      ".specimen__breadcrumb",
    ]) {
      expect(selectors, name).toContain(name);
    }
  });
});
