import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const agentsDir = join(root, ".kiro", "agents");

interface Rule {
  readonly capability: string;
  readonly effect: string;
  readonly match: readonly string[];
  readonly exclude?: readonly string[];
}

interface Agent {
  readonly keys: readonly string[];
  readonly fields: ReadonlyMap<string, string>;
  readonly body: string;
}

/** Splits an Agent_File into its front matter (one `key: value` per line) and its body. */
const readAgent = (name: string): Agent => {
  const text = readFileSync(join(agentsDir, `${name}.md`), "utf8");
  const lines = text.split("\n");
  expect(lines[0], `${name}.md starts with front matter`).toBe("---");
  const end = lines.indexOf("---", 1);
  expect(end, `${name}.md closes its front matter`).toBeGreaterThan(0);
  const keys: string[] = [];
  const fields = new Map<string, string>();
  for (const line of lines.slice(1, end)) {
    const separator = line.indexOf(": ");
    expect(separator, `the line "${line}" is key: value`).toBeGreaterThan(0);
    const key = line.slice(0, separator);
    keys.push(key);
    fields.set(key, line.slice(separator + 2));
  }
  return {
    keys,
    fields,
    body: lines
      .slice(end + 1)
      .join("\n")
      .trim(),
  };
};

const jsonField = (agent: Agent, key: string): unknown => JSON.parse(agent.fields.get(key) ?? "");
const rulesOf = (agent: Agent): readonly Rule[] =>
  (jsonField(agent, "permissions") as { rules: Rule[] }).rules;
const lastParagraph = (body: string): string => body.split(/\n\s*\n/).at(-1) ?? "";

const TEST_GLOBS = ["**/test/**", "**/tests/**", "**/__tests__/**", "**/*.test.*", "**/*.spec.*"];
const KEYS = ["name", "description", "tools", "includeMcpJson", "permissions"];

describe(".kiro/agents/smith.md", () => {
  it("1.1 is a Markdown agent with the five keys, one per line, named smith", () => {
    const smith = readAgent("smith");
    expect(smith.keys).toEqual(KEYS);
    expect(smith.fields.get("name")).toBe("smith");
    expect(smith.fields.get("description")?.length).toBeGreaterThan(0);
  });

  it("1.2 has exactly the tools read, write and run_mutants, and includes the MCP config", () => {
    const smith = readAgent("smith");
    expect(jsonField(smith, "tools")).toEqual(["read", "write", "@trickortest/run_mutants"]);
    expect(smith.fields.get("includeMcpJson")).toBe("true");
  });

  it("1.3 denies reading every path of the Test_Globs", () => {
    const reads = rulesOf(readAgent("smith")).filter((rule) => rule.capability === "fs_read");
    expect(reads).toEqual([{ capability: "fs_read", effect: "deny", match: TEST_GLOBS }]);
  });

  it("1.4 denies every write outside a mutants folder", () => {
    const writes = rulesOf(readAgent("smith")).filter((rule) => rule.capability === "fs_write");
    expect(writes).toEqual([
      { capability: "fs_write", effect: "deny", match: ["**"], exclude: ["**/mutants/**"] },
    ]);
    expect(rulesOf(readAgent("smith"))).toHaveLength(2);
  });

  it("1.5 has a short prompt that names its tools, the format, and never reads tests", () => {
    const { body } = readAgent("smith");
    expect(body.length).toBeGreaterThan(0);
    expect(body.length).toBeLessThanOrEqual(2000);
    for (const name of ["`read`", "`write`", "`run_mutants`"]) expect(body).toContain(name);
    expect(body).toContain(".kiro/steering/mutant-patches.md");
    expect(body).toContain("Never read a test file");
    expect(lastParagraph(body).startsWith("Done when")).toBe(true);
  });

  it("1.6 is done when every criterion has a mutant or a skip, and nothing is rejected", () => {
    const done = lastParagraph(readAgent("smith").body);
    expect(done).toContain("every criterion");
    expect(done).toContain("`skipped.json`");
    expect(done).toContain("`run_mutants`");
    expect(done).toContain("no rejected mutant");
  });
});

describe(".kiro/agents/hunter.md", () => {
  const MCP_TOOLS = ["run_mutants", "list_survivors", "show_mutant", "flag_test_conflict"];

  it("2.1 is a Markdown agent with the five keys, one per line, named hunter", () => {
    const hunter = readAgent("hunter");
    expect(hunter.keys).toEqual(KEYS);
    expect(hunter.fields.get("name")).toBe("hunter");
    expect(hunter.fields.get("description")?.length).toBeGreaterThan(0);
  });

  it("2.2 has exactly read, write and the four MCP tools, and includes the MCP config", () => {
    const hunter = readAgent("hunter");
    expect(jsonField(hunter, "tools")).toEqual([
      "read",
      "write",
      "@trickortest/run_mutants",
      "@trickortest/list_survivors",
      "@trickortest/show_mutant",
      "@trickortest/flag_test_conflict",
    ]);
    expect(hunter.fields.get("includeMcpJson")).toBe("true");
  });

  it("2.3 denies writes to the source, the mutants, the Kiro and Lock files and the runner config", () => {
    expect(rulesOf(readAgent("hunter"))).toEqual([
      {
        capability: "fs_write",
        effect: "deny",
        match: [
          "**/src/**",
          "**/mutants/**",
          ".kiro/**",
          "trickortest.lock.json",
          "trickortest.manifest.json",
          "**/vitest.config.*",
          "**/package.json",
        ],
      },
    ]);
  });

  it("2.4 has a short prompt that names the four tools and writes new test files only", () => {
    const { body } = readAgent("hunter");
    expect(body.length).toBeGreaterThan(0);
    expect(body.length).toBeLessThanOrEqual(2000);
    for (const name of MCP_TOOLS) expect(body).toContain(`\`${name}\``);
    expect(body).toContain("Write new test files only");
    expect(body).toContain("Never edit an existing test file");
    expect(lastParagraph(body).startsWith("Done when")).toBe(true);
  });

  it("2.5 calls flag_test_conflict with its three arguments, then stops", () => {
    const { body } = readAgent("hunter");
    expect(body).toContain(
      "call `flag_test_conflict` with `test`, `criterion` and `explanation`, then stop",
    );
  });

  it("2.6 stops at a BLOCKED message and names the steering file", () => {
    const { body } = readAgent("hunter");
    expect(body).toContain("`BLOCKED by Trick or Test`");
    expect(body).toContain("stop and report");
    expect(body).toContain(".kiro/steering/no-fake-tests.md");
  });

  it("2.7 is done when no promise survives, or every survivor left is flagged or explained", () => {
    const done = lastParagraph(readAgent("hunter").body);
    expect(done).toContain("`list_survivors`");
    expect(done).toContain("`total` of 0");
    expect(done).toContain("`run_mutants`");
    expect(done).toContain("`flag_test_conflict`");
    expect(done).toContain("explained to the user");
  });
});

describe(".kiro/agents/", () => {
  it("1.1 holds only the two agents, because Kiro reads every Markdown file there as an agent", () => {
    expect(existsSync(agentsDir)).toBe(true);
    expect(readdirSync(agentsDir, { recursive: true }).sort()).toEqual(["hunter.md", "smith.md"]);
  });
});
