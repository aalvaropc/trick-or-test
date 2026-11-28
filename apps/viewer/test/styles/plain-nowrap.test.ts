import { describe, expect, it } from "vitest";
import { parseRules, readStyleSheets } from "./css-source.js";

const rules = parseRules(Object.values(readStyleSheets()).join("\n"));

describe("15.10 Plain view cells do not break", () => {
  it("15.10 the rule .table-scroll td sets white-space: nowrap", () => {
    const found = rules
      .filter((r) => r.selector === ".table-scroll td" && r.context.length === 0)
      .map((r) => r.declarations["white-space"]);
    expect(found).toContain("nowrap");
  });
});
