import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  classNamesIn,
  hasSelector,
  listFiles,
  parseRules,
  readStyleSheets,
  srcRoot,
} from "./css-source.js";

const RETIRED_IN_SELECTOR = /\.hunt__(timeline|entry|time|commit)(?![\w-])/g;
const OLD_SHEETS = ["screens.css", "layout.css"];

const sheets = readStyleSheets();

/** The declarations of every rule of a sheet whose selector is exactly `selector`, merged. */
function declared(sheet: string, selector: string): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const r of parseRules(sheets[sheet] ?? "")) {
    if (r.selector === selector && r.context.length === 0) Object.assign(merged, r.declarations);
  }
  return merged;
}

describe("retired History classes", () => {
  it("35.9 no rule of screens.css or layout.css has a selector that names hunt__timeline, hunt__entry, hunt__time or hunt__commit", () => {
    for (const sheet of OLD_SHEETS) expect(sheets[sheet]?.length, sheet).toBeGreaterThan(0);
    const ruled = OLD_SHEETS.flatMap((sheet) =>
      parseRules(sheets[sheet] ?? "").flatMap((r) =>
        (r.selector.match(RETIRED_IN_SELECTOR) ?? []).map((name) => `${sheet}: ${name}`),
      ),
    );
    expect(ruled).toEqual([]);
  });

  it("35.9 the unscoped rules .hunt__blocked, .hunt__survivors-count and .hunt__killed are still there, unedited", () => {
    expect(declared("screens.css", ".hunt__blocked")).toEqual({
      margin: "0",
      padding: "0.5rem 1rem",
      border: "1px solid var(--amber)",
      "border-radius": "4px",
      color: "var(--amber)",
      "font-family": "var(--font-data)",
      "font-size": "var(--text-small)",
    });
    expect(declared("screens.css", ".hunt__survivors-count")).toEqual({
      "font-family": "var(--font-data)",
      "font-variant-numeric": "tabular-nums",
      color: "var(--ember)",
    });
    expect(declared("screens.css", ".hunt__killed")).toEqual({
      display: "flex",
      "flex-wrap": "wrap",
      gap: "0.75rem",
      margin: "0",
      padding: "0",
      "list-style": "none",
    });
  });

  it("35.9 hunt__survivors is not a retired class, because the Result line keeps it", () => {
    const source = readFileSync(join(srcRoot, "screens", "hunt", "HistoryRow.tsx"), "utf8");
    expect(classNamesIn(source)).toContain("hunt__survivors");
    expect(hasSelector(sheets["hunt.css"] ?? "", "hunt__survivors")).toBe(true);
  });

  it("35.9 every class a source uses under the History has a rule", () => {
    const files = [
      "screens/Hunt.tsx",
      ...listFiles(join(srcRoot, "screens", "hunt"))
        .filter((f) => f.endsWith(".tsx"))
        .map((f) => `screens/hunt/${f}`),
    ];
    const allCss = Object.values(sheets).join("\n");
    const used = [
      ...new Set(files.flatMap((f) => classNamesIn(readFileSync(join(srcRoot, f), "utf8")))),
    ];
    expect(used.length).toBeGreaterThan(10);
    expect(used.filter((name) => !hasSelector(allCss, name))).toEqual([]);
  });
});
