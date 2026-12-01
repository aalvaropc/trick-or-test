import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { LinkEntry, StoryEntry } from "../../src/loader/story.js";

const viewerRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const repoRoot = join(viewerRoot, "..", "..");

const file = JSON.parse(readFileSync(join(viewerRoot, "data", "story.json"), "utf8")) as Record<
  string,
  StoryEntry
>;
const entries = Object.values(file);

const linksOf = (e: StoryEntry): LinkEntry[] => [
  e.testsCommit,
  e.noticed.sourceLink,
  e.noticed.testLink,
  e.noticed.commitLink,
  ...e.builtInKiro.entries.map((x) => x.link),
];

type FileLink = Extract<LinkEntry, { path: string }>;
type LineTarget = FileLink & { line: number; lineText: string };

const fileLinks = (e: StoryEntry): FileLink[] =>
  linksOf(e).filter((l): l is FileLink => "path" in l);
const lineLinks = (e: StoryEntry): LineTarget[] =>
  fileLinks(e).filter((l): l is LineTarget => "line" in l);

const linesOf = (path: string): string[] =>
  readFileSync(join(repoRoot, path), "utf8").split(/\r?\n/);

describe("story file link targets", () => {
  it("7.9 every path of a Link_Entry exists", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      for (const l of fileLinks(e)) {
        expect(existsSync(join(repoRoot, l.path)), l.path).toBe(true);
      }
    }
  });

  it("7.9 every file holds at least the line its Link_Entry names", () => {
    for (const e of entries) {
      const targets = lineLinks(e);
      expect(targets.length).toBeGreaterThan(0);
      for (const l of targets) {
        expect(linesOf(l.path).length, `${l.path}:${l.line}`).toBeGreaterThanOrEqual(l.line);
      }
    }
  });

  it("7.9 every line text equals that line with the spaces at both ends removed", () => {
    for (const e of entries) {
      for (const l of lineLinks(e)) {
        expect(linesOf(l.path)[l.line - 1]?.trim(), `${l.path}:${l.line}`).toBe(l.lineText);
      }
    }
  });

  it("7.9 the committed targets are those of criterion 7.9, including line 194 for validation.test.ts and the commit 51dfc4dbdaa604a607a1530bcfb582e00bd6eccf", () => {
    const commit = "51dfc4dbdaa604a607a1530bcfb582e00bd6eccf";
    for (const e of entries) {
      expect(e.testsCommit).toMatchObject({ commit });
      expect(e.noticed.commitLink).toMatchObject({ commit });
      expect(e.noticed.sourceLink).toMatchObject({
        path: "examples/pricing/test/helpers/arbitraries.ts",
        line: 37,
        lineText: "amountCents: fc.integer({ min: 0, max: 10_000_000 }),",
      });
      expect(e.noticed.testLink).toMatchObject({
        path: "examples/pricing/test/validation.test.ts",
        line: 194,
        lineText: "{ kind: 'fixed', amountCents: -100, minSubtotalCents: 0 },",
      });
      expect(e.builtInKiro.entries.map((x) => (x.link as FileLink).path)).toEqual([
        ".kiro/specs/cart-pricing/requirements.md",
        ".kiro/specs/mutant-engine/requirements.md",
        ".kiro/specs/bestiary-viewer/tasks.md",
        ".kiro/steering/no-fake-tests.md",
        ".kiro/hooks/quality-gate.json",
      ]);
      for (const x of e.builtInKiro.entries) {
        expect("line" in x.link).toBe(false);
      }
    }
  });

  it("7.9 the Repository_Address and the Repository_Branch are the committed values", () => {
    for (const e of entries) {
      expect(e.repositoryAddress).toBe("https://github.com/aalvaropc/trick-or-test");
      expect(e.repositoryBranch).toBe("main");
    }
  });
});
