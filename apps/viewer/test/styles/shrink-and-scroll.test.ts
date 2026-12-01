import { describe, expect, it } from "vitest";
import { type CssRule, parseRules, readStyleSheets } from "./css-source.js";

const rules: CssRule[] = parseRules(Object.values(readStyleSheets()).join("\n"));

const VERDICT = '.page[data-screen="verdict"]';

/** The last value declared for a property on a selector outside any at-rule. */
const declared = (selector: string, property: string): string | undefined =>
  rules
    .filter((r) => r.selector === selector && r.context.length === 0)
    .map((r) => r.declarations[property])
    .filter((v) => v !== undefined)
    .at(-1);

describe("shrink and scroll", () => {
  it("bestiary-viewer 15.1 the generic selectors .app > *, .grid > * and .flex > * declare min-width 0", () => {
    for (const selector of [".app > *", ".grid > *", ".flex > *"]) {
      expect(declared(selector, "min-width"), selector).toBe("0");
    }
  });

  it('bestiary-viewer 15.1 every rule under .page[data-screen="verdict"] that declares flex, flex-basis or grid-column also declares min-width 0 or an overflow other than visible', () => {
    const sized = rules.filter(
      (r) =>
        r.selector.startsWith(VERDICT) &&
        ["flex", "flex-basis", "grid-column"].some((p) => r.declarations[p] !== undefined),
    );
    expect(sized.length).toBeGreaterThan(0);
    const columns = rules
      .filter((r) => r.selector.startsWith(VERDICT))
      .map((r) => r.declarations["grid-template-columns"])
      .filter((v): v is string => v !== undefined && !v.startsWith("repeat(auto-"));
    const shrinkingTracks = columns.length > 0 && columns.every((v) => v.includes("minmax(0"));
    // A rule in an at-rule often only places an item whose bounds come from its base rule, so
    // the declarations of every rule with the same selector are read together.
    const unsafe = sized.filter((r) => {
      const d: Record<string, string> = {};
      for (const same of rules.filter((x) => x.selector === r.selector)) {
        Object.assign(d, same.declarations);
      }
      const overflow = [d.overflow, d["overflow-x"], d["overflow-y"]].filter(
        (v): v is string => v !== undefined,
      );
      if (d["min-width"] === "0") return false;
      // An item only placed with grid-column sits in tracks that are themselves allowed to shrink.
      if (d.flex === undefined && d["flex-basis"] === undefined && shrinkingTracks) return false;
      if (overflow.some((v) => v !== "visible")) return false;
      // A box with a fixed pixel width or a maximum width cannot be pushed wider by its content.
      if (/^\d+px$/.test(d.width ?? "") || d["max-width"] !== undefined) return false;
      // Text that may break anywhere has a minimum content width of one character.
      return d["overflow-wrap"] !== "anywhere";
    });
    expect(unsafe.map((r) => `${r.context.join(" ")} ${r.selector}`)).toEqual([]);
  });

  it("bestiary-viewer 15.2 every rule that declares white-space pre or pre-wrap also declares overflow-wrap or overflow-x", () => {
    const pre = rules.filter((r) => /^pre(-wrap)?$/.test(r.declarations["white-space"] ?? ""));
    expect(pre.length).toBeGreaterThan(0);
    const loose = pre.filter(
      (r) =>
        r.declarations["overflow-wrap"] === undefined && r.declarations["overflow-x"] === undefined,
    );
    expect(loose.map((r) => r.selector)).toEqual([]);
  });
});
