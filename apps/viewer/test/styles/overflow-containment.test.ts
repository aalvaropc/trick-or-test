import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source.js";

const rules: CssRule[] = parseRules(Object.values(readStyleSheets()).join("\n"));

/** The last value declared for a property on a selector outside any at-rule. */
const declared = (selector: string, property: string): string | undefined =>
  rules
    .filter((r) => r.selector === selector && r.context.length === 0)
    .map((r) => r.declarations[property])
    .filter((v) => v !== undefined)
    .at(-1);

/** Flex or grid containers that hold wide content (design A1). */
const CONTAINERS = [
  ".specimen",
  ".specimen__change",
  ".specimen__line",
  ".specimen__details",
  ".seal__body",
  ".who-killed",
  ".verdict__seals",
];

const GENERIC = [".app > *", ".grid > *", ".flex > *"];

describe("15.1 flex and grid ancestors may shrink below their content", () => {
  for (const selector of [".specimen__details", ".specimen__line", ".specimen__change"]) {
    it(`15.1 ${selector} has min-width: 0`, () => {
      expect(declared(selector, "min-width")).toBe("0");
    });
  }

  it("15.1 the generic child selectors set min-width: 0", () => {
    for (const selector of GENERIC) {
      expect(declared(selector, "min-width"), selector).toBe("0");
    }
  });

  for (const selector of CONTAINERS) {
    it(`15.1 ${selector} is covered by a generic child rule or has its own min-width: 0`, () => {
      const covered = GENERIC.includes(selector) || declared(selector, "min-width") === "0";
      expect(covered).toBe(true);
    });
  }
});

describe("15.2 a code block scrolls inside its own box", () => {
  it("15.2 .specimen__change scrolls horizontally", () => {
    expect(declared(".specimen__change", "overflow-x")).toBe("auto");
  });

  it("15.2 .specimen__line pre is at most as wide as its line", () => {
    expect(declared(".specimen__line pre", "max-width")).toBe("100%");
  });
});
