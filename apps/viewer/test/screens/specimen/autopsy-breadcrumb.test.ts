import { describe, expect, it } from "vitest";
import { autopsyBreadcrumb } from "../../../src/screens/specimen/autopsy-breadcrumb.js";

const planted = { kind: "planted", criterionId: "7.4" } as const;
const other = { kind: "other", file: "src/a.ts", line: 3 } as const;

describe("autopsyBreadcrumb", () => {
  it("22.3 a planted bug with a title gives the link Verdict, the item Requirement <n>, <title>, then the id", () => {
    expect(autopsyBreadcrumb(planted, "Discounts", "oath-7.4-x")).toEqual([
      { kind: "link", label: "Verdict", href: "#/verdict" },
      { kind: "text", label: "Requirement 7, Discounts" },
      { kind: "id", id: "oath-7.4-x" },
    ]);
  });

  it("22.3 n is the part of the criterion id before the first dot", () => {
    const items = autopsyBreadcrumb({ kind: "planted", criterionId: "12.3.4" }, "T", "m");
    expect(items[1]).toEqual({ kind: "text", label: "Requirement 12, T" });
  });

  it("22.3 no title or an other bug omits the second item", () => {
    expect(autopsyBreadcrumb(planted, undefined, "m1").map((i) => i.kind)).toEqual(["link", "id"]);
    expect(autopsyBreadcrumb(other, "Ignored", "m1").map((i) => i.kind)).toEqual(["link", "id"]);
  });

  it("22.4 the last item alone carries the id of the bug", () => {
    const items = autopsyBreadcrumb(planted, "Discounts", "m1");
    expect(items.filter((i) => i.kind === "id")).toEqual([{ kind: "id", id: "m1" }]);
    expect(items[items.length - 1]).toEqual({ kind: "id", id: "m1" });
  });
});
