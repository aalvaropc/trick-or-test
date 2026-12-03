import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { flagTestConflictArgs } from "../../src/mcp/schemas.js";

const steering = fileURLToPath(
  new URL("../../../../.kiro/steering/no-fake-tests.md", import.meta.url),
);

/** The section `## When a test and the spec disagree`, up to the next `## ` heading. */
const section = (): string => {
  const text = readFileSync(steering, "utf8");
  const start = text.indexOf("## When a test and the spec disagree");
  expect(start, "the section exists").toBeGreaterThanOrEqual(0);
  const end = text.indexOf("\n## ", start + 3);
  return end === -1 ? text.slice(start) : text.slice(start, end);
};

describe("the steering names flag_test_conflict and its arguments", () => {
  it("16.6 the section names the Tool and the server", () => {
    expect(section()).toContain("`flag_test_conflict`");
    expect(section()).toContain("`trickortest`");
  });

  it("16.6 the section names the three arguments, and they are the keys of the input schema", () => {
    const keys = Object.keys(flagTestConflictArgs.shape);
    expect(keys).toEqual(["test", "criterion", "explanation"]);
    for (const key of keys) expect(section(), key).toContain(`\`${key}\``);
  });

  it("16.6 the section still says to stop and to tell the user", () => {
    expect(section()).toContain("Stop. Do not change the test and do not change the code");
    expect(section()).toContain("Then tell the user.");
  });
});
