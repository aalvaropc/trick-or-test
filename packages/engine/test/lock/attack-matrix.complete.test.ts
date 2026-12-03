// The Attack_Matrix is complete (agent-guard Requirements 14.1, 14.4, 14.12, 14.15 and 15.8),
// checked statically: the four Vector tables hold the 31 Vectors of Requirement 14.4 once each,
// with the name and result that the requirement gives; the four test files hold one test per
// Vector and none twice; and every test creates its own Decoy_Project.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { VECTOR_RESULTS, type VectorRow } from "../helpers/matrix-record.js";
import { GAP_VECTORS } from "../helpers/vector-table-gaps.js";
import { LAYER1_VECTORS } from "../helpers/vector-table-layer1.js";
import { LAYER2_VECTORS } from "../helpers/vector-table-layer2.js";
import { LAYER3_VECTORS } from "../helpers/vector-table-layer3.js";

const REQUIREMENTS = fileURLToPath(
  new URL("../../../../.kiro/specs/agent-guard/requirements.md", import.meta.url),
);

interface MatrixFile {
  readonly file: string;
  readonly table: readonly VectorRow[];
}

const FILES: readonly MatrixFile[] = [
  { file: "attack-matrix.layer1.test.ts", table: LAYER1_VECTORS },
  { file: "attack-matrix.layer2.test.ts", table: LAYER2_VECTORS },
  { file: "attack-matrix.layer3.test.ts", table: LAYER3_VECTORS },
  { file: "attack-matrix.gaps.test.ts", table: GAP_VECTORS },
];

const ALL_ROWS = FILES.flatMap(({ table }) => table);
const ONE_TO_31 = Array.from({ length: 31 }, (_, index) => index + 1);

const textOf = (file: string): string =>
  readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");

/** The 31 Vectors of Requirement 14 criterion 4: id, name and expected result. */
const requirementVectors = (): { id: number; name: string; result: string }[] => {
  const text = readFileSync(REQUIREMENTS, "utf8");
  const start = text.indexOf("4. THE Attack_Matrix SHALL contain these 31 Vectors");
  const end = text.indexOf("\n5. ", start);
  const results = VECTOR_RESULTS.join("|");
  const item = new RegExp(`^ {3}(\\d+)\\. (.+?): (${results})\\b`, "gm");
  return [...text.slice(start, end).matchAll(item)].map((match) => ({
    id: Number(match[1]),
    name: match[2] ?? "",
    result: match[3] ?? "",
  }));
};

/** The Vector ids named in the test names of a test file, in the order they appear. */
const testIdsOf = (text: string): number[] =>
  [
    ...text.matchAll(
      /vectorTestName\(\s*(?:layer1Vector|layer2Vector|layer3Vector|gapVector)\((\d+)\)\s*\)/g,
    ),
  ].map((match) => Number(match[1]));

/** The `it(` blocks of a test file, each from its `it(` to the next one. */
const testBlocksOf = (text: string): string[] => text.split(/\n {2}it\(/).slice(1);

/** Names of the functions of a file whose body calls `withDecoy(`. */
const decoyHelpersOf = (text: string): string[] =>
  [...text.matchAll(/^const (\w+) = async \(([\s\S]*?)^(?=const |describe\()/gm)]
    .filter((match) => (match[2] ?? "").includes("withDecoy("))
    .map((match) => match[1] ?? "");

describe("the Attack_Matrix is complete", () => {
  it("14.4 the four tables hold the 31 Vectors of Requirement 14.4 once each", () => {
    const required = requirementVectors();
    expect(required.map((vector) => vector.id)).toEqual(ONE_TO_31);
    const ids = ALL_ROWS.map((row) => row.id);
    expect([...ids].sort((a, b) => a - b)).toEqual(ONE_TO_31);
    for (const { file, table } of FILES) {
      const tableIds = table.map((row) => row.id);
      expect(tableIds, `${file}: the table is in the order of 14.4`).toEqual(
        [...tableIds].sort((a, b) => a - b),
      );
    }
    for (const row of ALL_ROWS) {
      const vector = required.find((entry) => entry.id === row.id);
      expect(row.name, `Vector ${row.id}`).toBe(vector?.name);
      expect(row.expected, `Vector ${row.id}`).toBe(vector?.result);
      expect(VECTOR_RESULTS, `Vector ${row.id}`).toContain(row.expected);
    }
  });

  it("14.1 each test file holds one test per Vector of its table, and no Vector twice", () => {
    const named: number[] = [];
    for (const { file, table } of FILES) {
      const ids = testIdsOf(textOf(file));
      expect(ids, file).toEqual(table.map((row) => row.id));
      named.push(...ids);
    }
    expect([...named].sort((a, b) => a - b)).toEqual(ONE_TO_31);
  });

  it("14.15 every test of the Attack_Matrix creates its own Decoy_Project", () => {
    for (const { file, table } of FILES) {
      const text = textOf(file);
      expect(text, file).not.toMatch(/\bbefore(All|Each)\(/);
      expect(text, file).not.toMatch(/\bmakeDecoyProject\(/);
      const helpers = decoyHelpersOf(text);
      const blocks = testBlocksOf(text);
      expect(blocks, file).toHaveLength(table.length);
      for (const block of blocks) {
        const ownDecoy =
          block.includes("withDecoy(") || helpers.some((name) => block.includes(`${name}(`));
        expect(ownDecoy, `${file}: ${block.slice(0, 60)}`).toBe(true);
      }
    }
  });

  it("15.8 every blocked, not covered, refused and by design Vector has a one-sentence Note", () => {
    for (const row of ALL_ROWS) {
      if (["denied", "asked", "restored"].includes(row.expected)) continue;
      expect(row.note, `Vector ${row.id}`).toMatch(/^[A-Z][\s\S]*\.$/);
      expect(row.note.slice(0, -1), `Vector ${row.id}: one sentence`).not.toContain(". ");
    }
  });
});
