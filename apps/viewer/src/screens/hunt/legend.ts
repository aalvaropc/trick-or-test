import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";
import { buildSealStrip, orderRecords } from "./history-rows.js";

export type HistoryLegendEntry = { status: CoverageStatus; word: string };
export type HistoryLegend = { entries: HistoryLegendEntry[]; groupedText: string };

const LEGEND_ORDER: readonly HistoryLegendEntry[] = [
  { status: "guarded", word: "guarded" },
  { status: "unguarded", word: "unguarded" },
  { status: "skipped", word: "set aside" },
  { status: "unattacked", word: "no bug planted" },
];

/**
 * The legend of 30.7: one entry per status present in any Record, in a fixed order, and the
 * grouped text read from the newest Ordered Record with a non-empty coverageByCriterion.
 */
export const buildHistoryLegend = (
  records: readonly HistoryRecord[],
): HistoryLegend | undefined => {
  const present = new Set<CoverageStatus>();
  for (const record of records) {
    for (const entry of record.coverageByCriterion ?? []) present.add(entry.status);
  }
  const newest = orderRecords(records)
    .reverse()
    .find((record) => (record.coverageByCriterion?.length ?? 0) > 0);
  if (newest === undefined) return undefined;
  const groups = buildSealStrip(newest.coverageByCriterion);
  const first = groups[0]?.requirement;
  const last = groups[groups.length - 1]?.requirement;
  const groupedText =
    first === last ? "grouped by requirement" : `grouped by requirement, ${first} to ${last}`;
  return { entries: LEGEND_ORDER.filter((entry) => present.has(entry.status)), groupedText };
};
