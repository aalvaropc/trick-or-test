import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const sheets = readStyleSheets();
const OLD_SHEETS = ["screens.css", "layout.css"];

const declared = (sheet: string, selector: string): Record<string, string> => {
  const merged: Record<string, string> = {};
  for (const r of parseRules(sheets[sheet] ?? "")) {
    if (r.selector === selector && r.context.length === 0) Object.assign(merged, r.declarations);
  }
  return merged;
};

describe("retired Plain view rules", () => {
  it("35.9 screens.css and layout.css hold no rule for .state-counts or its three descendant rules", () => {
    for (const sheet of OLD_SHEETS) expect(sheets[sheet]?.length, sheet).toBeGreaterThan(0);
    const ruled = OLD_SHEETS.flatMap((sheet) =>
      parseRules(sheets[sheet] ?? "")
        .filter((r) => /\.state-counts(?![\w-])/.test(r.selector))
        .map((r) => `${sheet}: ${r.selector}`),
    );
    expect(ruled).toEqual([]);
  });

  it("35.9 the six unscoped .table-scroll rules are still there, unedited", () => {
    expect(declared("screens.css", ".table-scroll table")).toEqual({
      width: "100%",
      "border-collapse": "collapse",
      "font-family": "var(--font-data)",
      "font-size": "var(--text-small)",
      "font-variant-numeric": "tabular-nums",
    });
    // The shared rule lists two selectors, so each of them holds its declarations too.
    const shared = {
      padding: "0.5rem 0.75rem",
      "border-bottom": "1px solid var(--rule)",
      "text-align": "left",
      "vertical-align": "top",
    };
    expect(declared("screens.css", ".table-scroll td")).toEqual({
      ...shared,
      "white-space": "nowrap",
    });
    expect(declared("screens.css", ".table-scroll th")).toEqual({
      ...shared,
      "font-weight": "400",
      "white-space": "nowrap",
    });
    expect(declared("screens.css", ".table-scroll th button")).toEqual({
      padding: "0",
      border: "0",
      background: "transparent",
      color: "var(--bone)",
      font: "inherit",
      "text-transform": "uppercase",
      "letter-spacing": "0.14em",
      cursor: "pointer",
    });
    expect(declared("screens.css", ".table-scroll th button:hover")).toEqual({
      color: "var(--bone)",
      "text-decoration": "underline",
    });
    expect(declared("screens.css", ".table-scroll th[aria-sort] button")).toEqual({
      color: "var(--verdigris)",
    });
  });
});
