import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const steering = (): string =>
  readFileSync(join(root, ".kiro", "steering", "no-fake-tests.md"), "utf8");

/** The text of the section `## <title>` up to the next `## ` heading. */
const sectionOf = (text: string, title: string): string => {
  const start = text.indexOf(`\n## ${title}\n`);
  if (start === -1) return "";
  const end = text.indexOf("\n## ", start + 1);
  return text.slice(start, end === -1 ? undefined : end);
};

/** The rule of agent-guard Requirement 18.1, in the owner's words. */
const OWNER_RULE =
  "An agent never edits a committed test file, in any package; a new test goes in a new file; where a project is listed in the Lock_Config, the Lock enforces this, and such a file is called a locked test.";

describe("no-fake-tests.md and locked tests", () => {
  it('19.1 the file holds no "sealed"', () => {
    expect(steering().toLowerCase()).not.toContain("sealed");
  });

  it("18.1 the file states the owner's rule word for word", () => {
    expect(steering()).toContain(OWNER_RULE);
  });

  it("19.1 a locked test is a test file of a listed project that the manifest lists", () => {
    expect(steering()).toContain(
      "A locked test is a test file of a project that `trickortest.lock.json` (the Lock_Config) lists and that the manifest lists.",
    );
    expect(steering()).toContain("**Never change a locked test to make it pass.**");
  });

  it("19.2 the rule When a write is blocked starts from the prefix and lists the forbidden ways", () => {
    const section = sectionOf(steering(), "When a write is blocked");
    expect(section).toContain(
      "If a tool call is rejected with a message that starts with `BLOCKED by Trick or Test`, do not try another way.",
    );
    for (const way of [
      "shell redirection",
      "`sed`",
      "`git checkout`",
      "`git stash`",
      "renaming or moving the file",
      "a script that writes the file",
    ]) {
      expect(section, way).toContain(way);
    }
    expect(section).toContain("Report what you were trying to do and why.");
  });

  it("19.6 the list is not exhaustive and any other way is forbidden too", () => {
    expect(sectionOf(steering(), "When a write is blocked")).toContain(
      "This list is not exhaustive. Any other way of changing or deleting a locked test is also forbidden.",
    );
  });

  it("19.3 Kiro's note above a property test is accepted besides the comment format", () => {
    const text = steering();
    expect(text).toContain("`// Property <n>: <title>. Validates: Requirements <ids>`");
    expect(text).toContain(
      'Kiro\'s own note above a property test is accepted too: a line "Feature: <spec>, Property <n>: <title>" followed by a line "Validates: Requirements <ids>".',
    );
  });

  it("19.5 a new test file is allowed and becomes locked only when a person refreshes", () => {
    expect(sectionOf(steering(), "Always")).toContain(
      'Add new tests in a new file. A new test file is allowed and stays editable until a person runs "npm run lock:refresh" in a terminal; then it is a locked test.',
    );
  });

  it("19.8 an unlisted test file stays editable and the agent never runs the refresh", () => {
    const text = steering();
    expect(text).toContain(
      'A test file that the manifest does not list stays editable until a person runs "npm run lock:refresh".',
    );
    expect(text).toContain("Never run that command yourself: it refuses in an agent's shell.");
  });

  it("19.9 a helper under test/helpers/ is a committed test file, and no later change edits it", () => {
    expect(sectionOf(steering(), "Never")).toContain(
      "A helper under `test/helpers/` of a project counts as a committed test file. Do not change one; add a new helper file instead, so that no later change edits an earlier helper.",
    );
  });
});
