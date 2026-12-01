import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { committedStory, type LinkEntry, type StoryEntry } from "../../src/loader/story.js";
import { buildRepoLink } from "../../src/screens/landing-story.js";

const viewerRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const viewerPath = (rel: string): string => join(viewerRoot, rel);
const readJson = (rel: string): unknown => JSON.parse(readFileSync(viewerPath(rel), "utf8"));

const file = readJson("data/story.json") as Record<string, StoryEntry>;
const ids = Object.keys(file);
const entry = file[ids[0] as string] as StoryEntry;

type Verdict = { mutants: { id: string; status: string }[] };
const before = readJson("public/demo/before/verdict.json") as Verdict;
const after = readJson("public/demo/after/verdict.json") as Verdict;
const starIds = before.mutants
  .filter(
    (m) =>
      m.status === "Survived" &&
      after.mutants.some((a) => a.id === m.id && (a.status === "Killed" || a.status === "Timeout")),
  )
  .map((m) => m.id);

const HOLE = /\{\{([^{}]*)\}\}/g;
const HOLE_ROOTS = new Set(["input", "spec", "bug", "promises", "line"]);

const links = (e: StoryEntry): LinkEntry[] => [
  e.testsCommit,
  e.noticed.sourceLink,
  e.noticed.testLink,
  e.noticed.commitLink,
  ...e.builtInKiro.entries.map((x) => x.link),
];

// Sentences: every prose field. Link texts are listed apart.
const sentences = (e: StoryEntry): string[] => [
  e.brokenHeading,
  e.plainWords,
  e.removed,
  e.testsSuffix,
  e.oneInputOpening,
  e.noticed.paragraph,
  e.noticed.followUp,
  e.neitherRemovesGuard,
  e.builtInKiro.opening,
  ...e.builtInKiro.entries.map((x) => x.description),
];
const linkTexts = (e: StoryEntry): string[] => links(e).map((l) => l.text);
const lineLinks = (e: StoryEntry) => links(e).filter((l) => "line" in l);

const sentencesOf = (text: string): string[] =>
  text
    .split(/[.?]/)
    .map((s) => s.trim())
    .filter((s) => s !== "");

describe("story file", () => {
  it("7.8 every limit of 7.4 holds for sentences, link texts, line numbers and the number of Built inside Kiro entries", () => {
    for (const s of sentences(entry)) {
      expect(s.length).toBeGreaterThanOrEqual(1);
      expect(s.length).toBeLessThanOrEqual(300);
    }
    for (const t of linkTexts(entry)) {
      expect(t.length).toBeGreaterThanOrEqual(1);
      expect(t.length).toBeLessThanOrEqual(80);
    }
    for (const l of lineLinks(entry)) {
      const line = (l as { line: number }).line;
      expect(Number.isInteger(line)).toBe(true);
      expect(line).toBeGreaterThanOrEqual(1);
      expect(line).toBeLessThanOrEqual(1_000_000);
    }
    expect(entry.builtInKiro.entries.length).toBeGreaterThanOrEqual(1);
    expect(entry.builtInKiro.entries.length).toBeLessThanOrEqual(10);
  });

  it("7.8 no story sentence holds a digit outside a hole", () => {
    for (const s of [...sentences(entry), ...linkTexts(entry)]) {
      expect(s.replace(HOLE, ""), s).not.toMatch(/[0-9]/);
    }
  });

  it("7.8 every hole root is one the Landing fills", () => {
    for (const s of [...sentences(entry), ...linkTexts(entry)]) {
      for (const m of s.matchAll(HOLE)) {
        const root = (m[1] ?? "").split(".")[0] ?? "";
        expect(HOLE_ROOTS.has(root), `${root} in ${s}`).toBe(true);
      }
      expect(s.replace(HOLE, "")).not.toContain("{{");
    }
    // The line hole belongs to link texts of entries with a line.
    for (const l of links(entry)) {
      if (l.text.includes("{{line}}")) expect("line" in l).toBe(true);
    }
    for (const s of sentences(entry)) expect(s).not.toContain("{{line}}");
  });

  it("7.8 the first link of Why nobody noticed carries a line and its line text, and the emphasis occurs in that line text", () => {
    const first = entry.noticed.sourceLink;
    expect(Number.isInteger(first.line)).toBe(true);
    expect(first.lineText.length).toBeGreaterThan(0);
    expect(first.lineText).toBe(first.lineText.trim());
    expect(entry.noticed.emphasis).toBeDefined();
    expect(first.lineText).toContain(entry.noticed.emphasis as string);
  });

  it("7.1 the committed file has an entry for the Star id read from the committed before and after runs, with every field of 7.1", () => {
    expect(starIds).toHaveLength(1);
    expect(ids).toEqual(starIds);
    expect(entry.repositoryAddress).toBe("https://github.com/aalvaropc/trick-or-test");
    expect(entry.repositoryBranch).toBe("main");
    expect(entry.plainWords.startsWith("In plain words:")).toBe(true);
    expect(entry.removed.startsWith("Removed:")).toBe(true);
    expect(entry.testsSuffix).toBe(", written by Kiro");
    expect(entry.testsCommit.text).toBe("see the commit");
    expect(entry.oneInputOpening).not.toBe("");
    expect(entry.noticed.paragraph).not.toBe("");
    expect(entry.noticed.followUp).toContain("{{input.0.coupon.amountCents}}");
    expect(entry.neitherRemovesGuard).toBe("Neither removes the guard.");
    expect(entry.builtInKiro.opening).not.toBe("");
    for (const e of entry.builtInKiro.entries) {
      expect(e.link.text).not.toBe("");
      expect(e.description).not.toBe("");
    }
    // Same object as the typed import.
    expect(committedStory).toEqual(file);
  });

  it("7.1 the Broken heading is We removed one guard. with no line", () => {
    expect(entry.brokenHeading).toBe("We removed one guard.");
    expect(entry.brokenHeading).not.toMatch(/line/i);
    expect(entry.brokenHeading).not.toMatch(/[0-9]/);
  });

  it("7.5 every Link_Entry builds a link", () => {
    const ref = { address: entry.repositoryAddress, branch: entry.repositoryBranch };
    for (const l of links(entry)) {
      const url = buildRepoLink(ref, l);
      expect(url, l.text).toBeDefined();
      expect(url).toMatch(/^https:\/\/github\.com\/aalvaropc\/trick-or-test\/(blob|commit)\//);
    }
  });

  it("10.6 no sentence of the file has more than 20 words or an exclamation mark", () => {
    for (const s of [...sentences(entry), ...linkTexts(entry)]) {
      expect(s).not.toContain("!");
      for (const part of sentencesOf(s)) {
        expect(part.split(/\s+/).length, part).toBeLessThanOrEqual(20);
      }
    }
  });

  it("7.2 the file lives outside public/demo and outside src", () => {
    const path = viewerPath("data/story.json");
    expect(path.endsWith("/apps/viewer/data/story.json")).toBe(true);
    expect(path).not.toContain("/public/demo/");
    expect(path).not.toContain("/src/");
  });
});
