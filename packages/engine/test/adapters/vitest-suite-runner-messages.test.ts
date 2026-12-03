import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SuiteRunner } from "../../src/adapters/vitest-suite-runner.js";

const root = join(import.meta.dirname, "..", "fixtures", "suite-runner");
const importErrorRoot = join(import.meta.dirname, "..", "fixtures", "suite-runner-import-error");

describe("SuiteRunner.run failure messages", () => {
  it("8.4 failureMessages is parallel to files and tests, a string for a failed test and null for a passed one", async () => {
    const result = await SuiteRunner.run(root, {
      timeLimitMs: 60_000,
      testFiles: ["fail.test.ts"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const tests = result.value.files[0]?.tests ?? [];
    const messages = result.value.failureMessages?.[0] ?? [];
    expect(messages).toHaveLength(tests.length);
    const failed = tests.findIndex((t) => t.name === "fails on purpose");
    const passed = tests.findIndex((t) => t.name === "passes first");
    expect(messages[failed]).toContain("expected 1 to be 2");
    expect(messages[passed]).toBeNull();
  });

  it("8.4 a file-level failure gets one entry, parallel to its one test", async () => {
    const result = await SuiteRunner.run(importErrorRoot, { timeLimitMs: 60_000 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.failureMessages).toHaveLength(result.value.files.length);
    expect(result.value.failureMessages?.[0]).toHaveLength(1);
  });
});
