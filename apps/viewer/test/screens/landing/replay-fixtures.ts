import type { RunModel } from "../../../src/loader/run-model.js";
import type { StoryEntry } from "../../../src/loader/story.js";
import { selectStar } from "../../../src/screens/landing-select-star.js";
import { run } from "./select-star-fixtures.js";

const STAR_ID = "oath-7.4-floor";
const SOURCE_LINE = "  return Math.max(0, Math.min(raw, subtotal));";
const GUARD = "test/guard-7.4.test.ts";

type Editable = {
  verdict: {
    baselineTests: unknown[];
    coverage: unknown[];
    metadata: Record<string, unknown>;
  };
  report: { files: Record<string, unknown> };
  mutants: { original?: string; replacement?: string; species?: string }[];
};

const claimingTest = {
  id: "test/a.test.ts::one",
  kind: "example",
  claims: [{ criterion: "7.4" }],
};

function dress(model: RunModel, tests: unknown[], status: string): RunModel {
  const m = model as unknown as Editable;
  m.verdict.baselineTests = tests;
  m.verdict.metadata = { specName: "cart-pricing", gitCommit: "0123456789abcdef" };
  m.verdict.coverage = [
    { criterion: "7.4", status, text: "The discount never makes the total negative." },
    { criterion: "1.1", status: "guarded", text: "Another promise." },
  ];
  m.report.files = { "src/a.ts": { source: `\n\n${SOURCE_LINE}\n` } };
  const [mutant] = m.mutants;
  if (mutant !== undefined) {
    mutant.original = "Math.max(0, Math.min(raw, subtotal))";
    mutant.replacement = "Math.min(raw, subtotal)";
    mutant.species = "Oathbreaker";
  }
  return model;
}

export const GUARD_TESTS = [`${GUARD}::g1`, `${GUARD}::g2`];

export function replayRuns() {
  const base = [
    claimingTest,
    { id: "test/a.test.ts::two", kind: "property" },
    { id: "test/b.test.ts::three", kind: "example" },
  ];
  const before = dress(
    run({ mutants: [{ id: STAR_ID, status: "Survived", requirement: "7.4" }] }),
    base,
    "unguarded",
  );
  const after = dress(
    run({
      mutants: [
        { id: STAR_ID, status: "Killed", requirement: "7.4", killingTests: [GUARD_TESTS[0] ?? ""] },
      ],
    }),
    [...base, { id: GUARD_TESTS[0], kind: "example" }, { id: GUARD_TESTS[1], kind: "property" }],
    "guarded",
  );
  const picked = selectStar(before, after);
  if (!picked.ok) throw new Error("fixture has no Star");
  return { before, after, star: picked.star, numbers: picked.numbers };
}

export const ENTRY: StoryEntry = {
  repositoryAddress: "https://example.test/repo",
  repositoryBranch: "main",
  brokenHeading: "We removed one guard.",
  plainWords: "In plain words: one promise of {{promises}} is broken.",
  removed: "Removed: the floor at zero.",
  testsSuffix: ", written by Kiro",
  testsCommit: { text: "see the commit", commit: "a".repeat(40) },
  oneInputOpening: "",
  noticed: {
    paragraph: "",
    sourceLink: { text: "x", path: "a.ts", line: 1, lineText: "x" },
    followUp: "",
    testLink: { text: "x", path: "a.ts", line: 1, lineText: "x" },
    commitLink: { text: "x", commit: "a".repeat(40) },
  },
  neitherRemovesGuard: "",
  builtInKiro: { opening: "", entries: [] },
};
