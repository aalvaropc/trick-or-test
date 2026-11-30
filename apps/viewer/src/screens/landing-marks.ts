import type { BaselineTest } from "trick-or-test/report";

export type Mark = { testId: string; kind: "property" | "example"; ringed: boolean };
export type MarkGroup = { label: string; marks: (Mark & { crossed?: boolean })[] };

/** A test id reads "<file>::<test name>". */
const fileOf = (testId: string): string => {
  const at = testId.indexOf("::");
  return at === -1 ? testId : testId.slice(0, at);
};

const labelOf = (file: string): string => {
  const base = file.slice(file.lastIndexOf("/") + 1);
  return base.endsWith(".test.ts") ? base.slice(0, -".test.ts".length) : base;
};

const toMark = (t: BaselineTest, criterionId: string): Mark => ({
  testId: t.id,
  kind: t.kind === "property" ? "property" : "example",
  ringed: (t.claims ?? []).some((c) => c.criterion === criterionId),
});

const group = (
  tests: readonly BaselineTest[],
  criterionId: string,
  killing?: ReadonlySet<string>,
): MarkGroup[] => {
  const byFile = new Map<string, MarkGroup>();
  for (const t of tests) {
    const file = fileOf(t.id);
    let g = byFile.get(file);
    if (g === undefined) {
      g = { label: labelOf(file), marks: [] };
      byFile.set(file, g);
    }
    const mark = toMark(t, criterionId);
    g.marks.push(killing === undefined ? mark : { ...mark, crossed: killing.has(t.id) });
  }
  return [...byFile.values()];
};

export function groupBaselineTests(
  tests: readonly BaselineTest[],
  criterionId: string,
): MarkGroup[] {
  return group(tests, criterionId);
}

const newTests = (before: readonly BaselineTest[], after: readonly BaselineTest[]) => {
  const known = new Set(before.map((t) => t.id));
  return after.filter((t) => !known.has(t.id));
};

export function newTestGroups(
  before: readonly BaselineTest[],
  after: readonly BaselineTest[],
  criterionId: string,
  killing: readonly string[],
): MarkGroup[] {
  return group(newTests(before, after), criterionId, new Set(killing));
}

export function newTestsPhrase(
  beforeTests: readonly BaselineTest[],
  afterTests: readonly BaselineTest[],
): string {
  const added = newTests(beforeTests, afterTests);
  const m = added.length;
  const files = new Set(added.map((t) => fileOf(t.id)));
  const beforeFiles = new Set(beforeTests.map((t) => fileOf(t.id)));
  const [only] = [...files];
  const inNewFile = files.size === 1 && only !== undefined && !beforeFiles.has(only);
  const count = `${m} ${m === 1 ? "new test" : "new tests"}`;
  return inNewFile ? `${count} in a new file.` : `${count}.`;
}
