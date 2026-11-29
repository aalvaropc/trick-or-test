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

describe("15.1 the grid items of the Specimen details may shrink", () => {
  it("15.1 the style sheet gives .specimen__section a min-width of 0", () => {
    expect(declared(".specimen__section", "min-width")).toBe("0");
  });
});
