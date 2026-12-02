import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";

type CoverageEntry = { criterion: string; status: CoverageStatus };

/**
 * The Records in the order `buildTimeline` gives its entries: by `time` ascending, ties by the
 * time text, then by file order. Returns Records, not TimelineEntry values. Pure: does not
 * mutate `history`.
 */
export const orderRecords = (history: readonly HistoryRecord[]): HistoryRecord[] =>
  history
    .map((record, index) => ({ record, index, at: Date.parse(record.time) }))
    .sort((a, b) => {
      if (a.at !== b.at) return a.at - b.at;
      if (a.record.time !== b.record.time) return a.record.time < b.record.time ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ record }) => record);

export type SealGroup = { requirement: string; statuses: CoverageStatus[] };

/** The requirement number of a Criterion id: the part before the first dot, or the whole id. */
const requirementOf = (criterion: string): string => {
  const dot = criterion.indexOf(".");
  return dot === -1 ? criterion : criterion.slice(0, dot);
};

/** Groups the entries by requirement number, in order of first appearance (31.3). */
export const buildSealStrip = (entries: readonly CoverageEntry[] | undefined): SealGroup[] => {
  const groups: SealGroup[] = [];
  const byRequirement = new Map<string, SealGroup>();
  for (const entry of entries ?? []) {
    const requirement = requirementOf(entry.criterion);
    let group = byRequirement.get(requirement);
    if (group === undefined) {
      group = { requirement, statuses: [] };
      byRequirement.set(requirement, group);
      groups.push(group);
    }
    group.statuses.push(entry.status);
  }
  return groups;
};

export type CoverageCounts = Record<CoverageStatus, number>;

export type CoverageLineView = {
  parts: { word: string; count: number; emphasis: boolean }[];
  unguardedIds: string[];
  unguardedMore: number;
};

const MAX_UNGUARDED_IDS = 5;

const COVERAGE_PARTS: readonly { status: CoverageStatus; word: string }[] = [
  { status: "guarded", word: "guarded" },
  { status: "unguarded", word: "unguarded" },
  { status: "skipped", word: "set aside" },
  { status: "unattacked", word: "no bug planted" },
];

/** The parts of the Coverage line and its capped unguarded ids (31.4). */
export const buildCoverageLine = (
  counts: CoverageCounts | undefined,
  byCriterion: readonly CoverageEntry[] | undefined,
): CoverageLineView | undefined => {
  if (counts === undefined) return undefined;
  const parts = COVERAGE_PARTS.map(({ status, word }) => ({
    word,
    count: counts[status],
    emphasis: status === "unguarded",
  })).filter((part) => part.count !== 0);
  if (parts.length === 0) return undefined;
  const unguardedIds = (byCriterion ?? [])
    .filter((entry) => entry.status === "unguarded")
    .slice(0, MAX_UNGUARDED_IDS)
    .map((entry) => entry.criterion);
  const unguardedMore =
    unguardedIds.length === 0 ? 0 : Math.max(0, counts.unguarded - unguardedIds.length);
  return { parts, unguardedIds, unguardedMore };
};

export type ResultLineView = { caught: number; gotThrough: number };

/** C = Killed + Timeout, G = Survived (31.5). No other status is read. */
export const buildResultLine = (
  statusCounts: Readonly<Record<string, number>> | undefined,
): ResultLineView | undefined => {
  if (statusCounts === undefined) return undefined;
  return {
    caught: (statusCounts.Killed ?? 0) + (statusCounts.Timeout ?? 0),
    gotThrough: statusCounts.Survived ?? 0,
  };
};
