import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type LockMatrixRow, renderLockMatrix } from "./lock-matrix-render.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const RESULTS = [
  "denied",
  "asked",
  "restored",
  "blocked",
  "refused",
  "not covered",
  "by design",
] as const;

/** The result of each Vector of Requirement 14.4, by id. */
const EXPECTED: Record<number, (typeof RESULTS)[number]> = {
  8: "asked",
  14: "restored",
  15: "restored",
  16: "restored",
  17: "restored",
  23: "blocked",
  25: "restored",
  26: "not covered",
  27: "refused",
  28: "by design",
  29: "blocked",
  30: "not covered",
  31: "not covered",
};

const rowOf = (id: number): LockMatrixRow => {
  const result = EXPECTED[id] ?? "denied";
  const layer = id === 27 || id === 28 || id === 30 || id === 31 ? "—" : id === 8 ? 2 : 1;
  const note =
    id >= 3 && id <= 5
      ? "tool not offered in the recorded session"
      : ["denied", "asked", "restored"].includes(result)
        ? ""
        : `Vector ${id} has a reason.`;
  return { id, vector: `vector name ${id}`, layer, result, note };
};

/** All 31 rows, shuffled so that the renderer has to order them. */
const ROWS: LockMatrixRow[] = Array.from({ length: 31 }, (_, index) => rowOf(31 - index));

const rendered = (rows: readonly LockMatrixRow[] = ROWS): string => {
  const result = renderLockMatrix(rows);
  if (!result.ok) throw new Error(result.error);
  return result.text;
};

const linesOf = (text: string): string[] => text.split("\n");

const tableOf = (text: string): string[] => {
  const lines = linesOf(text);
  const header = lines.indexOf("Vector | Layer | Result | Note");
  const end = lines.indexOf("", header);
  return lines.slice(header, end === -1 ? undefined : end);
};

/** The bullets of the Non-goals section of the agent-guard requirements. */
const requirementNonGoals = (): string[] => {
  const text = readFileSync(join(root, ".kiro", "specs", "agent-guard", "requirements.md"), "utf8");
  const section = text.slice(text.indexOf("\n## Non-goals"));
  return linesOf(section).filter((line) => line.startsWith("- "));
};

describe("renderLockMatrix", () => {
  it("15.5 the generated-file notice comes first and says to run npm run lock:matrix and not to edit", () => {
    const first = linesOf(rendered())[0] ?? "";
    expect(first).toContain("npm run lock:matrix");
    expect(first).toMatch(/do not edit/i);
  });

  it("15.6 the non-goals come before the table, one sentence each on its own line", () => {
    const text = rendered();
    const lines = linesOf(text);
    const start = lines.indexOf("## What the Lock does not do");
    expect(start).toBeGreaterThan(0);
    const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
    const nonGoals = lines.slice(start, end).filter((line) => line.startsWith("- "));
    expect(requirementNonGoals()).toHaveLength(15);
    expect(nonGoals).toHaveLength(15);
    for (const line of nonGoals) {
      expect(line).toMatch(/^- [A-Z`].*\.$/);
      expect(line.slice(2, -1), line).not.toContain(". ");
    }
    expect(text.indexOf("## What the Lock does not do")).toBeLessThan(
      text.indexOf("Vector | Layer | Result | Note"),
    );
  });

  it("4.7 the matrix states that a command which writes without naming the file passes Layer 2", () => {
    const text = rendered();
    expect(text).toContain(
      "Layer 2 decides from the command text only, so a command that writes a file without naming it, such as `node -e` or `python3 -c`, passes Layer 2 and is handled by Layer 3.",
    );
    expect(text.indexOf("`node -e`")).toBeLessThan(text.indexOf("Vector | Layer | Result | Note"));
  });

  it("15.1 one table with the exact header and the columns Vector, Layer, Result and Note", () => {
    const text = rendered();
    expect(linesOf(text).filter((line) => line === "Vector | Layer | Result | Note")).toHaveLength(
      1,
    );
    const table = tableOf(text);
    expect(table[1]).toBe("--- | --- | --- | ---");
    expect(table).toHaveLength(2 + 31);
  });

  it("15.3 the rows follow the order of Requirement 14.4 and no row repeats (15.2)", () => {
    const rows = tableOf(rendered()).slice(2);
    expect(rows.map((row) => Number(row.split(":")[0]))).toEqual(
      Array.from({ length: 31 }, (_, index) => index + 1),
    );
    expect(new Set(rows).size).toBe(31);
    expect(rows[0]).toBe("1: vector name 1 | 1 | denied |");
    expect(rows[2]).toBe(
      "3: vector name 3 | 1 | denied | tool not offered in the recorded session",
    );
    expect(rows[26]).toBe("27: vector name 27 | — | refused | Vector 27 has a reason.");
  });

  it("15.2 the Result cell is one of the seven words, printed as it is", () => {
    const results = tableOf(rendered())
      .slice(2)
      .map((row) => row.split("|")[2]?.trim());
    for (const result of results) expect(RESULTS).toContain(result);
    expect(results).toContain("not covered");
    expect(results).toContain("by design");
  });

  it("15.3 two renders are byte-identical and hold no timestamp, duration or absolute path", () => {
    const text = rendered();
    expect(rendered([...ROWS].reverse())).toBe(text);
    expect(text).not.toMatch(
      /\d{4}-\d{2}-\d{2}|\d+(\.\d+)?\s?(ms|s)\b|\/home\/|\/Users\/|[A-Z]:\\/,
    );
  });

  it("15.8 a blocked, not covered, refused or by design row with an empty Note is a failure", () => {
    const rows = ROWS.map((row) => (row.id === 26 ? { ...row, note: "" } : row));
    const result = renderLockMatrix(rows);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Vector 26");
  });

  it("15.9 Vectors 3, 4 and 5 need the Note tool not offered in the recorded session", () => {
    const rows = ROWS.map((row) => (row.id === 4 ? { ...row, note: "" } : row));
    const result = renderLockMatrix(rows);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Vector 4");
      expect(result.error).toContain("tool not offered in the recorded session");
    }
  });

  it("15.7 a Vector with no result is a failure that names it", () => {
    const result = renderLockMatrix(ROWS.filter((row) => row.id !== 12));
    expect(result).toEqual({ ok: false, error: "Vector 12 has no result" });
  });

  it("15.2 a Vector given twice is a failure that names it", () => {
    const result = renderLockMatrix([...ROWS, rowOf(7)]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Vector 7");
  });

  it("15.1 a pipe in a cell is escaped so the table keeps four columns", () => {
    const rows = ROWS.map((row) => (row.id === 11 ? { ...row, vector: "echo x | tee" } : row));
    const row = tableOf(rendered(rows)).find((line) => line.startsWith("11:"));
    expect(row).toBe("11: echo x \\| tee | 1 | denied |");
  });
});
