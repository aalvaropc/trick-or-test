// Feature: bestiary-story, Property 26: The Change box context is bounded and the parts round-trip
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildChangeBox,
  CONTEXT_AFTER,
  CONTEXT_BEFORE,
} from "../../../src/screens/specimen/change-box.js";

const text = fc.stringMatching(/^[ab =>]{0,8}$/);

const change = fc
  .record({
    lines: fc.array(text, { minLength: 1, maxLength: 20 }),
    first: fc.nat(19),
    span: fc.nat(2),
    startColumn: fc.nat(9),
    endColumn: fc.nat(9),
    replacement: fc.stringMatching(/^[ab =>\n]{0,8}$/),
  })
  .map((c) => {
    const startIndex = c.first % c.lines.length;
    const endIndex = Math.min(c.lines.length - 1, startIndex + c.span);
    const startLine = c.lines[startIndex] ?? "";
    const endLine = c.lines[endIndex] ?? "";
    const startColumn = 1 + Math.min(c.startColumn, startLine.length);
    let endColumn = 1 + Math.min(c.endColumn, endLine.length);
    if (endIndex === startIndex && endColumn < startColumn) endColumn = startColumn;
    return {
      lines: c.lines,
      startIndex,
      endIndex,
      startColumn,
      endColumn,
      replacement: c.replacement,
    };
  });

describe("buildChangeBox properties", () => {
  it("24.4 24.5 24.11 the context is bounded and the parts of a one-line change round-trip", () => {
    fc.assert(
      fc.property(change, (c) => {
        const source = c.lines.join("\n");
        const box = buildChangeBox(
          "src/a.ts",
          {
            start: { line: c.startIndex + 1, column: c.startColumn },
            end: { line: c.endIndex + 1, column: c.endColumn },
          },
          undefined,
          "mutated",
          c.replacement,
          source,
        );
        if (box.kind !== "rows") return;
        const firstChanged = box.lines.findIndex((l) => l.sign !== "");
        const lastChanged = box.lines.findLastIndex((l) => l.sign !== "");
        expect(firstChanged).toBeGreaterThanOrEqual(0);
        expect(firstChanged).toBeLessThanOrEqual(CONTEXT_BEFORE);
        expect(box.lines.length - 1 - lastChanged).toBeLessThanOrEqual(CONTEXT_AFTER);
        expect(box.lines.slice(0, firstChanged).every((l) => l.sign === "")).toBe(true);

        const removed = box.lines.filter((l) => l.sign === "-");
        const added = box.lines.filter((l) => l.sign === "+");
        const [only] = removed;
        const [addedOnly] = added;
        if (removed.length === 1 && added.length === 1 && only?.parts && addedOnly?.parts) {
          const line = c.lines[c.startIndex] ?? "";
          const replaced =
            line.slice(0, c.startColumn - 1) + c.replacement + line.slice(c.endColumn - 1);
          expect(
            only.parts
              .filter((p) => p.kind !== "added")
              .map((p) => p.text)
              .join(""),
          ).toBe(line);
          expect(
            addedOnly.parts
              .filter((p) => p.kind !== "removed")
              .map((p) => p.text)
              .join(""),
          ).toBe(replaced);
        }
      }),
    );
  });
});
