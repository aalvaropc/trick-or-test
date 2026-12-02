import type { BaselineTest, KillClass, TestKind } from "trick-or-test/report";
import { MAX_TEST_NAMES } from "./specimen-view.js";

export type CaughtByTest = { name: string; kind: TestKind | undefined };
export type CaughtByGroup = {
  /** Undefined for an id with no `::`. */
  file: string | undefined;
  /** Killing tests of the group that are shown. */
  k: number;
  /** Baseline tests of the same file, undefined without `baselineTests`. */
  m: number | undefined;
  /** "<file> · K of its M tests", "K of its M tests" or "<file>" (26.6, 26.12). */
  text: string;
  tests: CaughtByTest[];
};
export type CaughtByView = {
  kind: "names";
  /** "K of the N tests failed with the bug in place."; undefined without `baselineTests` (26.12). */
  sentence: string | undefined;
  groups: CaughtByGroup[];
  shownCount: number;
  /** R, the names not shown. */
  hidden: number;
  /** "R more tests are not shown.", undefined when R is 0. */
  hiddenSentence: string | undefined;
  killClassSentence: string | undefined;
};
export type CaughtByNoNames = { kind: "no-names"; timedOut: boolean; text: string };

/** "R more tests are not shown." (26.6, 26.9). */
export function hiddenSentence(r: number): string | undefined {
  if (r <= 0) return undefined;
  return r === 1 ? "1 more test is not shown." : `${r} more tests are not shown.`;
}

const KILL_CLASS_SENTENCE: Partial<Record<KillClass, string>> = {
  both: "Caught by both kinds of test.",
  "properties-only": "Caught by property tests only.",
  "examples-only": "Caught by example tests only.",
};

const split = (id: string): { file: string | undefined; name: string } => {
  const cut = id.indexOf("::");
  return cut === -1
    ? { file: undefined, name: id }
    : { file: id.slice(0, cut), name: id.slice(cut + 2) };
};

const groupKey = (id: string): string => {
  const { file } = split(id);
  return file === undefined ? `id:${id}` : `file:${file}`;
};

/** What the "What caught it" section shows for a killed Bug (26.5 to 26.8, 26.12). */
export function buildCaughtBy(
  killingTests: readonly string[],
  baselineTests: readonly BaselineTest[] | undefined,
  killClass: KillClass | undefined,
  timedOut: boolean,
): CaughtByView | CaughtByNoNames {
  if (killingTests.length === 0) {
    return {
      kind: "no-names",
      timedOut,
      text: timedOut
        ? "The suite timed out with the bug in place."
        : "No test names were recorded.",
    };
  }
  const shown = killingTests.slice(0, MAX_TEST_NAMES);
  const kinds = new Map<string, TestKind>();
  const perGroup = new Map<string, number>();
  for (const t of baselineTests ?? []) {
    const id = String(t.id);
    kinds.set(id, t.kind);
    perGroup.set(groupKey(id), (perGroup.get(groupKey(id)) ?? 0) + 1);
  }
  const byKey = new Map<string, CaughtByGroup>();
  const groups: CaughtByGroup[] = [];
  for (const id of shown) {
    const key = groupKey(id);
    const { file, name } = split(id);
    let group = byKey.get(key);
    if (group === undefined) {
      group = {
        file,
        k: 0,
        m: baselineTests === undefined ? undefined : (perGroup.get(key) ?? 0),
        text: "",
        tests: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.k += 1;
    group.tests.push({ name, kind: kinds.get(id) });
  }
  for (const g of groups) {
    const count = g.m === undefined ? undefined : `${g.k} of its ${g.m} tests`;
    g.text =
      count === undefined ? (g.file ?? "") : g.file === undefined ? count : `${g.file} · ${count}`;
  }
  if (baselineTests === undefined) {
    for (const g of groups) if (g.file === undefined) g.text = g.tests[0]?.name ?? "";
  }
  const hidden = killingTests.length - shown.length;
  return {
    kind: "names",
    sentence:
      baselineTests === undefined
        ? undefined
        : `${killingTests.length} of the ${baselineTests.length} tests failed with the bug in place.`,
    groups,
    shownCount: shown.length,
    hidden,
    hiddenSentence: hiddenSentence(hidden),
    killClassSentence: killClass === undefined ? undefined : KILL_CLASS_SENTENCE[killClass],
  };
}
