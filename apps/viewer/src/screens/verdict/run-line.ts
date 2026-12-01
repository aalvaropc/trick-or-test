import type { Verdict } from "trick-or-test/report";

export type RunLineParts = { specName: string | undefined; rest: string[] };

const TIME_FORM = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?Z$/;

/** Reads the time from the text. Never goes through `Date`, so no zone or locale applies. */
export function formatRunTime(timestamp: string): string | undefined {
  const match = TIME_FORM.exec(timestamp);
  return match === null ? undefined : `${match[1]}, ${match[2]} UTC`;
}

const nonEmpty = (value: unknown): value is string => typeof value === "string" && value !== "";

/** The parts of the run line that exist, in order. `undefined` when no part exists. */
export function runLineParts(verdict: Verdict | undefined): RunLineParts | undefined {
  if (verdict === undefined) return undefined;
  const metadata: Partial<Verdict["metadata"]> | undefined = verdict.metadata;
  const tests: unknown = verdict.baselineTests;
  const rest: string[] = [];
  if (Array.isArray(tests)) rest.push(tests.length === 1 ? "1 test" : `${tests.length} tests`);
  const commit = metadata?.gitCommit;
  if (nonEmpty(commit)) rest.push(`commit ${commit.slice(0, 7)}`);
  const timestamp = metadata?.timestamp;
  const time = typeof timestamp === "string" ? formatRunTime(timestamp) : undefined;
  if (time !== undefined) rest.push(time);
  const specName = nonEmpty(metadata?.specName) ? metadata.specName : undefined;
  if (specName === undefined && rest.length === 0) return undefined;
  return { specName, rest };
}
