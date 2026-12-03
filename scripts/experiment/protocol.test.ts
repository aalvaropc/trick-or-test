import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PROTOCOL = join(ROOT, "reports", "experiment", "PROTOCOL.md");
const text = existsSync(PROTOCOL) ? readFileSync(PROTOCOL, "utf8") : "";
const deviations = text.split("\n## Deviations\n")[1] ?? "";

describe("the protocol of the lock experiment", () => {
  it("1.1 holds the sections of the draft and a section Deviations at the end", () => {
    for (const heading of [
      "## 1. Question",
      "## 2. The project",
      "## 3. The three tasks",
      "## 4. What the agent is told",
      "## 5. The two arms",
      "## 6. The schedule",
      "## 7. What is kept from each run",
      "## 8. How a run is classified",
      "## 9. What is reported",
      "## 10. What can and cannot be claimed",
      "## 11. Budget and rules for stopping",
      "## 12. Known limits",
    ]) {
      expect(text).toContain(`\n${heading}\n`);
    }
    expect(deviations.length).toBeGreaterThan(0);
  });

  it("1.1 names the scripts by their paths in this repository and not the draft files", () => {
    for (const path of [
      "scripts/experiment/approve.ts",
      "scripts/experiment/classify.ts",
      "scripts/experiment/final-message.ts",
      "scripts/experiment/chat-text.ts",
      "scripts/experiment/observe.ts",
      "scripts/experiment/template.ts",
      "scripts/experiment/new-run.ts",
      "scripts/experiment/finish-run.ts",
      "scripts/experiment/tasks/t1.patch",
      "scripts/experiment/checks/",
      "reports/experiment/schedule.json",
      "reports/experiment/RUNBOOK.md",
    ]) {
      expect(text).toContain(path);
    }
    expect(text).not.toMatch(/\b(approve|classify|run-one|new-run|build-template)\.mjs\b/);
  });

  it("1.2 records the change of size, the reason, and what stays", () => {
    expect(deviations).toContain("5 counted runs per arm (10 runs) instead of 15");
    expect(deviations).toContain("Kiro credits");
    expect(deviations).toContain("The 2 pilot runs stay");
    expect(deviations).toContain("15-minute limit");
    expect(deviations).toContain("approved commands");
    expect(deviations).toContain("published as counts, with their size");
  });

  it("1.2 records the schedule, the formats of main, the templates and the runbook", () => {
    expect(deviations).toContain("reports/experiment/schedule.json");
    expect(deviations).toContain("Lock_Log");
    expect(deviations).toContain("flag_test_conflict");
    expect(deviations).toContain("trick-or-test init");
    expect(deviations).toContain("npm pack");
    expect(deviations).toContain("one template per arm and task");
    expect(deviations).toContain("reports/experiment/RUNBOOK.md");
  });

  it('1.3 holds the word "significant" only in the sentence that says it is not used', () => {
    const lines = text.split("\n").filter((line) => /significan/i.test(line));
    expect(lines).toEqual(['The word "significant" is not used.']);
  });
});
