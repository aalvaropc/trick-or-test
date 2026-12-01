// Feature: bestiary-story, Property 13: The count phrase follows the files of the New tests
// **Validates: Requirements 6.1**
import fc from "fast-check";
import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { newTestsPhrase } from "../../../src/screens/landing-marks.js";

const ids = fc.uniqueArray(
  fc.record({
    file: fc.constantFrom("a", "b", "c"),
    name: fc.constantFrom("one", "two", "three", "four"),
  }),
  { maxLength: 8, selector: (t) => `${t.file}::${t.name}` },
);
const toTests = (list: readonly { file: string; name: string }[]) =>
  list.map(
    ({ file, name }) => ({ id: `${file}.test.ts::${name}`, kind: "example" }) as BaselineTest,
  );

describe("landing-marks phrase properties", () => {
  it("6.1 the phrase follows the count and the files of the New tests", () => {
    fc.assert(
      fc.property(ids, ids, (beforeList, afterList) => {
        const before = toTests(beforeList);
        const after = toTests(afterList);
        const phrase = newTestsPhrase(before, after);

        const beforeIds = new Set(before.map((t) => t.id));
        const added = after.filter((t) => !beforeIds.has(t.id));
        const files = new Set(added.map((t) => t.id.split("::")[0]));
        const beforeFiles = new Set(before.map((t) => t.id.split("::")[0]));
        const [onlyFile] = [...files];
        const inNewFile =
          added.length >= 1 &&
          files.size === 1 &&
          onlyFile !== undefined &&
          !beforeFiles.has(onlyFile);

        expect(phrase.endsWith("in a new file.")).toBe(inNewFile);
        expect(phrase.startsWith(`${added.length} `)).toBe(true);
        expect(/^\d+ new tests/.test(phrase)).toBe(added.length !== 1);
      }),
    );
  });
});
