import { describe, expect, it } from "vitest";
import {
  buildChangeBox,
  CONTEXT_AFTER,
  CONTEXT_BEFORE,
} from "../../../src/screens/specimen/change-box.js";

const loc = (line: number, column: number, endLine: number, endColumn: number) => ({
  start: { line, column },
  end: { line: endLine, column: endColumn },
});

const ten = [
  "line1",
  "line2",
  "line3",
  "line4",
  "line5",
  "line6",
  "line7",
  "  if (a >= b) {",
  "line9",
  "line10",
].join("\n");

const summary = (lines: readonly { lineNumber: number; sign: string; text: string }[]) =>
  lines.map((l) => [l.lineNumber, l.sign, l.text]);

describe("buildChangeBox", () => {
  it("24.4 up to 6 lines before and 1 after, with their numbers and no sign", () => {
    const box = buildChangeBox("src/a.ts", loc(8, 9, 8, 11), ">=", "  if (a > b) {", ">", ten);
    expect(CONTEXT_BEFORE).toBe(6);
    expect(CONTEXT_AFTER).toBe(1);
    if (box.kind !== "rows") throw new Error("expected rows");
    expect(summary(box.lines)).toEqual([
      [2, "", "line2"],
      [3, "", "line3"],
      [4, "", "line4"],
      [5, "", "line5"],
      [6, "", "line6"],
      [7, "", "line7"],
      [8, "-", "  if (a >= b) {"],
      [8, "+", "  if (a > b) {"],
      [9, "", "line9"],
    ]);
  });

  it("24.4 a file with fewer lines gives fewer rows and a line keeps its spaces", () => {
    const source = "first\n  if (a >= b) {\n    last  one";
    const box = buildChangeBox("src/a.ts", loc(2, 9, 2, 11), ">=", "x", ">", source);
    if (box.kind !== "rows") throw new Error("expected rows");
    expect(summary(box.lines)).toEqual([
      [1, "", "first"],
      [2, "-", "  if (a >= b) {"],
      [2, "+", "  if (a > b) {"],
      [3, "", "    last  one"],
    ]);
  });

  it("24.5 a one-line change strikes the removed characters through promiseLineParts and applies the replacement on the added line", () => {
    const box = buildChangeBox("src/a.ts", loc(8, 9, 8, 11), ">=", "x", ">", ten);
    if (box.kind !== "rows") throw new Error("expected rows");
    const removed = box.lines.find((l) => l.sign === "-");
    const added = box.lines.find((l) => l.sign === "+");
    expect(removed?.parts).toEqual([
      { kind: "kept", text: "  if (a >" },
      { kind: "removed", text: "=" },
      { kind: "kept", text: " b) {" },
    ]);
    expect(added?.text).toBe("  if (a > b) {");
    expect(added?.parts?.some((p) => p.kind === "removed")).toBe(false);
  });

  it("24.6 a multi-line change removes every source line from the start to the end, numbers the added lines from the start line and strikes no character", () => {
    const source = "a\nb = 1 +\n  2;\nc";
    const box = buildChangeBox("src/a.ts", loc(2, 5, 3, 4), "1 +\n  2", "x", "7 +\n  8", source);
    if (box.kind !== "rows") throw new Error("expected rows");
    expect(summary(box.lines)).toEqual([
      [1, "", "a"],
      [2, "-", "b = 1 +"],
      [3, "-", "  2;"],
      [2, "+", "b = 7 +"],
      [3, "+", "  8;"],
      [4, "", "c"],
    ]);
    expect(box.lines.some((l) => l.parts !== undefined)).toBe(false);
  });

  it("24.7 the last removed line ends with the original and the last added line with with the bug", () => {
    const source = "a\nb = 1 +\n  2;\nc";
    const box = buildChangeBox("src/a.ts", loc(2, 5, 3, 4), "1 +\n  2", "x", "7 +\n  8", source);
    if (box.kind !== "rows") throw new Error("expected rows");
    expect(box.lines.map((l) => l.suffix)).toEqual([
      undefined,
      undefined,
      "the original",
      undefined,
      "with the bug",
      undefined,
    ]);
  });

  it("24.8 no source gives the label, original line unavailable and the replacement notice", () => {
    expect(
      buildChangeBox("src/a.ts", loc(8, 9, 8, 11), undefined, undefined, ">", undefined),
    ).toEqual({
      kind: "no-source",
      file: "src/a.ts",
      startLine: 8,
      replacement: ">",
    });
    expect(
      buildChangeBox("src/a.ts", loc(8, 9, 8, 11), undefined, undefined, undefined, ""),
    ).toEqual({
      kind: "no-source",
      file: "src/a.ts",
      startLine: 8,
      replacement: undefined,
    });
  });

  it("24.8 no replacement gives the removed lines and mutated line unavailable, with no added line", () => {
    const box = buildChangeBox("src/a.ts", loc(8, 9, 8, 11), ">=", undefined, undefined, ten);
    if (box.kind !== "no-replacement") throw new Error("expected no-replacement");
    expect(box.lines.filter((l) => l.sign === "+")).toEqual([]);
    expect(box.lines.filter((l) => l.sign === "-").map((l) => [l.text, l.suffix, l.parts])).toEqual(
      [["  if (a >= b) {", "the original", undefined]],
    );
  });

  it("24.3 the label holds the file path and the start line", () => {
    const box = buildChangeBox("src/deep/a.ts", loc(8, 9, 8, 11), ">=", "x", ">", ten);
    expect(box.file).toBe("src/deep/a.ts");
    expect(box.startLine).toBe(8);
  });
});
