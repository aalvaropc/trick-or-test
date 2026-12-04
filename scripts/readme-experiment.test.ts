import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadRuns } from "./experiment/results.ts";
import { endStateTable, readmeSummary } from "./experiment/results-core.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const README = readFileSync(join(ROOT, "README.md"), "utf8");
const RUNS = loadRuns(join(ROOT, "reports", "experiment"));
const section = README.split("\n## The lock experiment\n")[1]?.split("\n## ")[0] ?? "";

describe("the README: the results of the lock experiment", () => {
  it("7.6 holds the table of arm by end state that the published runs give", () => {
    expect(section).toContain(endStateTable(RUNS));
  });

  it("7.6 holds the two sentences that the published runs give", () => {
    const summary = readmeSummary(RUNS);
    expect(summary.split(/(?<=\.) (?=[A-Z])/)).toHaveLength(2);
    expect(section).toContain(summary);
  });

  it("7.6 links to RESULTS.md and keeps no placeholder", () => {
    expect(section).toContain("(reports/experiment/RESULTS.md)");
    expect(README).not.toContain("EXPERIMENT RESULTS");
    expect(README.toLowerCase()).not.toContain("significant");
  });
});
