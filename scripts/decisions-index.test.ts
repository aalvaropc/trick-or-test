import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const decisions = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "decisions");
const index = readFileSync(join(decisions, "README.md"), "utf8");
const records = readdirSync(decisions).filter((name) => /^\d{4}-.+\.md$/.test(name));

/** The index row that links the record: a table line holding `](<file>)`. */
const rowOf = (file: string): string | undefined =>
  index.split("\n").find((line) => line.startsWith("|") && line.includes(`](${file})`));

describe("the index of decision records", () => {
  it("18.10 the folder holds the records 0001 to 0007", () => {
    expect(records.map((name) => name.slice(0, 4))).toEqual([
      "0001",
      "0002",
      "0003",
      "0004",
      "0005",
      "0006",
      "0007",
    ]);
  });

  it.each(records)("18.10 %s has a row in docs/decisions/README.md", (file) => {
    expect(rowOf(file), `no row for ${file}`).toBeDefined();
    expect(rowOf(file)).toContain(`[${file.slice(0, 4)}](${file})`);
  });

  it("18.10 the row of 0006 names its title and its status from the front matter", () => {
    expect(rowOf("0006-playwright-for-browser-level-viewer-checks.md")).toMatch(
      /\| Playwright for browser-level viewer checks +\| Accepted +\|$/,
    );
  });

  it("18.10 the row of 0007 names its title and Accepted", () => {
    expect(rowOf("0007-quality-gate-stop-output.md")).toMatch(
      /\| Stop hook output and the quality gate +\| Accepted +\|$/,
    );
  });
});
