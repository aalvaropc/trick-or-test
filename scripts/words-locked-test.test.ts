import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

const AGENTS = "AGENTS.md";
const PRODUCT = ".kiro/steering/product.md";
const TECH = ".kiro/steering/tech.md";

/** The `## Glossary` section of a spec's requirements.md, up to the next `## ` heading. */
const glossaryOf = (spec: string): string => {
  const text = read(`.kiro/specs/${spec}/requirements.md`);
  const start = text.indexOf("\n## Glossary\n");
  if (start === -1) return "";
  const end = text.indexOf("\n## ", start + 1);
  return text.slice(start, end === -1 ? undefined : end);
};

describe("the word locked test in AGENTS.md, product.md and tech.md", () => {
  it.each([AGENTS, PRODUCT, TECH])('18.1 %s holds no "sealed"', (path) => {
    expect(read(path).toLowerCase()).not.toContain("sealed");
  });

  it("18.1 AGENTS.md states the rule on committed tests and the locked test", () => {
    expect(read(AGENTS)).toContain(
      "- Edit a committed test file in any package, to make it pass or for any other reason. A new test goes in a new file. Where a project is listed in `trickortest.lock.json` the Lock enforces this and the file is called a locked test. See `.kiro/steering/no-fake-tests.md`.",
    );
    expect(read(AGENTS)).toContain("passes through the hooks that guard locked tests.");
  });

  it("18.2 product.md has the vocabulary row locked test with the wider rule, and no row sealed test", () => {
    const rows = read(PRODUCT)
      .split("\n")
      .filter((line) => line.startsWith("| "));
    const row = rows.find((line) => line.startsWith("| locked test "));
    expect(row, "the row locked test").toBeDefined();
    expect(row).toContain(
      "| A test file of a project that `trickortest.lock.json` lists and that the manifest lists. Agents may not change it through their tools. The wider rule: an agent never edits a committed test file in any package, and a new test goes in a new file |",
    );
    expect(rows.some((line) => line.toLowerCase().startsWith("| sealed test"))).toBe(false);
  });

  it("18.3 the rule about cheating keeps its first sentence and states what the Lock does", () => {
    expect(read(PRODUCT)).toContain(
      '- Never say the tool "prevents cheating". The accurate claim: the Lock blocks writes to locked tests through the write tools and through the shell commands that it recognises, restores locked files after any other change, keeps the bytes that it found, and reports each restore.',
    );
  });

  it("18.4 the tech.md rule Edit files with the file tools says locked tests", () => {
    const rule = read(TECH)
      .split("\n")
      .find((line) => line.startsWith("- **Edit files with the file tools.**"));
    expect(rule).toContain("the hooks that guard locked tests, so they are denied.");
  });

  it("18.6 the edited files use seal only for the state of a criterion, never for a test file", () => {
    for (const path of [AGENTS, TECH, ".kiro/steering/no-fake-tests.md"]) {
      expect(read(path), path).not.toMatch(/\bseal/i);
    }
    expect(read(PRODUCT).match(/\bseal\w*/gi)).toEqual(["seal"]);
    expect(read(PRODUCT)).toContain("a seal is a requirement's status");
  });
});

describe("the glossaries of the older specs", () => {
  it.each(["cart-pricing", "mutant-engine", "bestiary-viewer"])(
    '18.5 the glossary of %s holds no "sealed test"',
    (spec) => {
      const glossary = glossaryOf(spec);
      expect(glossary, `${spec} has a Glossary`).not.toBe("");
      expect(glossary.toLowerCase()).not.toContain("sealed test");
    },
  );

  it("18.6 the bestiary-viewer glossary still defines the Seal of a criterion", () => {
    expect(glossaryOf("bestiary-viewer")).toContain(
      "- **Seal**: The drawing of a Criterion's Coverage_Status",
    );
  });
});
