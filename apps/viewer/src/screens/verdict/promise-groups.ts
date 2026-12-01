import type { RequirementTitle } from "trick-or-test/report";
import type { SealEntry } from "../../bestiary/coverage.js";

export type PromiseGroup = {
  number: string;
  title: string | undefined;
  rows: SealEntry[];
  counts: { word: string; count: number }[];
  open: boolean;
};

const STATUS_ORDER: SealEntry["status"][] = [
  "guarded",
  "unguarded",
  "skipped",
  "unattacked",
  "unrecognised",
];

const WORDS: Record<SealEntry["status"], string> = {
  guarded: "guarded",
  unguarded: "unguarded",
  skipped: "set aside",
  unattacked: "no bug planted",
  unrecognised: "unrecognised status",
};

const LEGEND_TEXT: Record<SealEntry["status"], string> = {
  guarded: "guarded: the planted bug was caught",
  unguarded: "unguarded: it got through",
  skipped: "set aside: no bug can show it",
  unattacked: "no bug planted",
  unrecognised: "unrecognised status",
};

export function statusWord(entry: SealEntry): string {
  return WORDS[entry.status];
}

/** The heading of the promises block (Requirement 16.6). */
export function promiseHeading(count: number): string {
  return count === 1 ? "The 1 promise of the spec" : `All ${count} promises of the spec`;
}

function groupKey(criterion: string): string {
  const dot = criterion.indexOf(".");
  return dot === -1 ? criterion : criterion.slice(0, dot);
}

/** Groups by requirement number in order of first appearance (Requirement 16.8, 16.9). */
export function groupPromises(
  entries: readonly SealEntry[],
  requirements: readonly RequirementTitle[] | undefined,
): PromiseGroup[] {
  const byKey = new Map<string, SealEntry[]>();
  for (const entry of entries) {
    const key = groupKey(entry.criterion);
    const rows = byKey.get(key);
    if (rows === undefined) byKey.set(key, [entry]);
    else rows.push(entry);
  }
  return [...byKey].map(([number, rows]) => ({
    number,
    title: requirements?.find((r) => String(r.requirement) === number)?.title,
    rows,
    counts: STATUS_ORDER.map((status) => ({
      word: WORDS[status],
      count: rows.filter((r) => r.status === status).length,
    })).filter((c) => c.count > 0),
    open: rows.some((r) => r.status === "unguarded"),
  }));
}

/** One entry per status that at least one promise has (Requirement 16.7). */
export function promiseLegend(
  entries: readonly SealEntry[],
): { status: SealEntry["status"]; count: number; text: string }[] {
  return STATUS_ORDER.map((status) => ({
    status,
    count: entries.filter((e) => e.status === status).length,
    text: LEGEND_TEXT[status],
  })).filter((l) => l.count > 0);
}
