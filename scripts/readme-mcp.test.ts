import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The section `## The MCP server` of the README, up to the next `## ` heading. */
const mcpSection = (): string => {
  const text = readFileSync(join(root, "README.md"), "utf8");
  const start = text.indexOf("## The MCP server");
  expect(start, "the README has a section The MCP server").toBeGreaterThanOrEqual(0);
  const end = text.indexOf("\n## ", start + 3);
  return end === -1 ? text.slice(start) : text.slice(start, end);
};

describe("the MCP server section of the README", () => {
  it("16.7 one row for each of the four tools", () => {
    for (const tool of ["run_mutants", "list_survivors", "show_mutant", "flag_test_conflict"]) {
      expect(mcpSection(), tool).toMatch(new RegExp(`^\\| \`${tool}\``, "m"));
    }
  });

  it("16.7 the start command and the registration", () => {
    expect(mcpSection()).toContain("node packages/engine/dist/mcp/server.js");
    expect(mcpSection()).toContain("`.kiro/settings/mcp.json`");
  });

  it("9.1 16.7 the time budget of one call, with the measurement and its date", () => {
    expect(mcpSection()).toContain("29 November 2026");
    expect(mcpSection()).toContain("300 seconds");
  });
});
