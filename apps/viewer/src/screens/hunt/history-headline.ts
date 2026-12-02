import type { HistoryRecord } from "trick-or-test/report";
import { orderRecords } from "./history-rows.js";

/** The History's single <h1> text (30.3). The first matching case wins. */
export const historyHeadline = (records: readonly HistoryRecord[]): string => {
  if (records.length === 0) return "No history was loaded.";
  const ordered = orderRecords(records);
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const n = ordered.length;
  if (n >= 2 && first?.coverageCounts !== undefined && last?.coverageCounts !== undefined) {
    return `${n} runs. Promises guarded ${first.coverageCounts.guarded} → ${last.coverageCounts.guarded}.`;
  }
  if (n === 1 && first?.coverageCounts !== undefined) {
    const a = first.coverageCounts.guarded;
    return a === 1 ? "1 run. 1 promise guarded." : `1 run. ${a} promises guarded.`;
  }
  return n === 1 ? "1 run." : `${n} runs.`;
};

/** The lead paragraph under the headline (30.6). undefined when there is no Record. */
export const historyLead = (records: readonly HistoryRecord[]): string | undefined => {
  if (records.length === 0) return undefined;
  const lead = "One row per run, oldest first.";
  const lengths = records.map((record) => record.coverageByCriterion?.length ?? 0);
  const p = lengths[0] ?? 0;
  if (p === 0 || lengths.some((length) => length !== p)) return lead;
  return `${lead} Each row shows the seals of all ${p} promises after that run.`;
};

/** True when the foot of the History is wanted (30.8). */
export const wantsFoot = (records: readonly HistoryRecord[]): boolean =>
  records.some((record) => record.coverageCounts !== undefined);
