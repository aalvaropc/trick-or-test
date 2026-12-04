import { computeCoverageView } from "../../bestiary/coverage.js";
import type { RunModel } from "../../loader/run-model.js";
import { plantedCounts } from "./planted.js";

export type Tone = "good" | "bad" | "plain";

export type FigureValue = {
  text: string;
  caption: string | undefined;
  tone: Tone;
  testId: string | undefined;
};

export type FigureEntry = {
  id: "planted" | "promises" | "stryker" | "tests" | "killed";
  label: string;
  values: FigureValue[];
  wide: boolean;
};

/**
 * 100 x detected / total rounded half up to one decimal, by integer arithmetic.
 * Tenths = floor((2000 D + T) / (2 T)). `total` below 1 gives "0.0".
 */
export function formatPercent(detected: number, total: number): string {
  if (total < 1) return "0.0";
  const tenths = Math.floor((2000 * detected + total) / (2 * total));
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

const value = (
  count: number | string,
  caption: string | undefined,
  tone: Tone = "plain",
  testId: string | undefined = undefined,
): FigureValue => ({ text: String(count), caption, tone, testId });

const badWhenNotZero = (n: number): Tone => (n === 0 ? "plain" : "bad");

export type PromiseTally = {
  guarded: number;
  unguarded: number;
  skipped: number;
  unattacked: number;
  unrecognised: number;
};

/**
 * The Seals of a Run counted by status: the tally of the "Promises" figure (14.9), and the count
 * of unguarded promises that the tab shows (haunted-tab 1.5). Undefined when the Run has no Seal.
 */
export function promiseTally(model: RunModel): PromiseTally | undefined {
  const seals = computeCoverageView(model);
  if (seals.length === 0) return undefined;
  const tally = { guarded: 0, unguarded: 0, skipped: 0, unattacked: 0, unrecognised: 0 };
  for (const seal of seals) tally[seal.status] += 1;
  return tally;
}

/** The Figures of the Verdict, in the order and under the conditions of Requirement 14.9. */
export function buildFigures(model: RunModel): FigureEntry[] {
  if (model.verdict === undefined) return [];
  const entries: FigureEntry[] = [];

  const planted = plantedCounts(model);
  if (planted.total >= 1) {
    const values = [
      value(planted.caught, "caught", "good", "headline-killed"),
      value(
        planted.gotThrough,
        "got through",
        badWhenNotZero(planted.gotThrough),
        "headline-surviving",
      ),
    ];
    if (planted.inTheDark !== 0) values.push(value(planted.inTheDark, "in code no test runs"));
    entries.push({ id: "planted", label: "Planted bugs", values, wide: false });
  }

  const tally = promiseTally(model);
  if (tally !== undefined) {
    const values = [
      value(tally.guarded, "guarded", "good"),
      value(tally.unguarded, "unguarded", badWhenNotZero(tally.unguarded)),
      value(tally.skipped, "set aside"),
    ];
    if (tally.unattacked !== 0) values.push(value(tally.unattacked, "no bug planted"));
    if (tally.unrecognised !== 0) values.push(value(tally.unrecognised, "unrecognised status"));
    entries.push({ id: "promises", label: "Promises", values, wide: false });
  }

  const stryker = model.verdict.strykerCounts;
  if (stryker !== undefined && stryker.total >= 1) {
    entries.push({
      id: "stryker",
      label: "StrykerJS score",
      values: [
        value(`${stryker.detected} of ${stryker.total}`, undefined),
        value(`${formatPercent(stryker.detected, stryker.total)} %`, "of its own changes caught"),
      ],
      wide: false,
    });
  }

  const baseline: unknown = model.verdict.baselineTests;
  if (Array.isArray(baseline)) {
    const properties =
      model.verdict.baselineTests?.filter((t) => t.kind === "property").length ?? 0;
    const examples = model.verdict.baselineTests?.filter((t) => t.kind === "example").length ?? 0;
    entries.push({
      id: "tests",
      label: "Tests",
      values: [
        value(baseline.length, undefined),
        value(`${properties} property, ${examples} example`, undefined),
      ],
      wide: false,
    });
  }

  let killed = 0;
  let both = 0;
  let propertiesOnly = 0;
  let examplesOnly = 0;
  for (const m of model.mutants) {
    if (m.state !== "killed") continue;
    killed += 1;
    const killClass = m.verdictEntry?.killClass;
    if (killClass === "both") both += 1;
    else if (killClass === "properties-only") propertiesOnly += 1;
    else if (killClass === "examples-only") examplesOnly += 1;
  }
  if (killed >= 1) {
    const unnamed = killed - both - propertiesOnly - examplesOnly;
    const values = [
      value(both, "by both kinds of test"),
      value(propertiesOnly, "by property tests only"),
      value(examplesOnly, "by example tests only"),
    ];
    if (unnamed !== 0) values.push(value(unnamed, "with no test named"));
    entries.push({
      id: "killed",
      label: `${killed} caught in all, planted bugs and strays`,
      values,
      wide: true,
    });
  }

  return entries;
}
