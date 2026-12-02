import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const SPECIMEN = '.page[data-screen="specimen"]';
const sheets = readStyleSheets();
const specimen = parseRules(sheets["specimen.css"] ?? "").filter((r) => r.context.length === 0);
const all = Object.values(sheets).flatMap((css) => parseRules(css));

const rule = (selector: string) => specimen.find((r) => r.selector === `${SPECIMEN} ${selector}`);
const declared = (selector: string, property: string): string | undefined =>
  rule(selector)?.declarations[property];

describe("Change box: one scroll for the rows, added rows marked by their sign", () => {
  it("24.12 the rows element keeps the spaces of the lines and scrolls on its own", () => {
    expect(declared(".specimen__change-rows", "white-space")).toBe("pre");
    expect(declared(".specimen__change-rows", "overflow-x")).toBe("auto");
    expect(declared(".specimen__change-box", "overflow-x")).toBe("auto");
  });

  it("24.12 the body of the rows is as wide as the widest line and never narrower than the box", () => {
    expect(declared(".specimen__change-rows tbody", "display")).toBe("block");
    expect(declared(".specimen__change-rows tbody", "width")).toBe("max-content");
    expect(declared(".specimen__change-rows tbody", "min-width")).toBe("100%");
  });

  it("24.12 no line cell and no code element of the box scrolls on its own", () => {
    const scoped = all.filter((r) => r.selector.startsWith(`${SPECIMEN} `));
    for (const cls of [
      ".specimen__change-line",
      ".specimen__change-text",
      ".specimen__change-row",
      ".specimen__change-row td",
    ]) {
      for (const r of scoped.filter((x) => x.selector === `${SPECIMEN} ${cls}`)) {
        for (const p of ["overflow", "overflow-x"]) {
          expect(r.declarations[p], `${cls} ${p}`).toBeUndefined();
        }
      }
    }
  });

  it('27.4 an added row is found by data-sign="+", not by the row before it', () => {
    expect(declared('.specimen__change-row[data-sign="+"]', "background")).toBe("var(--ink)");
    expect(declared('.specimen__change-row[data-sign="+"] .specimen__change-sign', "color")).toBe(
      "var(--ember)",
    );
    expect(sheets["specimen.css"] ?? "").not.toMatch(/specimen__change-row:has\(del\)/);
  });

  it('24.7 27.4 the words "the original" and "with the bug" are in the mist colour token', () => {
    expect(declared(".specimen__change-state", "color")).toBe("var(--mist)");
    expect(declared(".specimen__change-state", "font-family")).toBeUndefined();
  });
});
