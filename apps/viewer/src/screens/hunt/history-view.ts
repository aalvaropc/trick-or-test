import type { HistoryRecord } from "trick-or-test/report";
import { buildTimeline, type TimelineEntry } from "../../hunt/timeline.js";
import type { RunModel } from "../../loader/run-model.js";
import { historyHeadline, historyLead, wantsFoot } from "./history-headline.js";
import {
  buildCoverageLine,
  buildResultLine,
  buildSealStrip,
  type CoverageLineView,
  orderRecords,
  type ResultLineView,
  type SealGroup,
} from "./history-rows.js";
import { orderKilledList } from "./killed-order.js";
import { buildHistoryLegend, type HistoryLegend } from "./legend.js";
import { firstRunSentence, newlyGuardedSentence, sinceRunSentence } from "./newly-caught.js";

/** More ids than this make a Newly caught list a Long list (31.9). */
export const LONG_LIST_THRESHOLD = 12;

const COMMIT_LENGTH = 7;

export type HistoryRowView = {
  entry: TimelineEntry;
  runNumber: number;
  time: string;
  commit: string;
  commitShort: string;
  seals: SealGroup[];
  coverage: CoverageLineView | undefined;
  result: ResultLineView | undefined;
  caughtSentence: string | undefined;
  guardedSentence: string | undefined;
  killedIds: string[];
  isLong: boolean;
};

export type HistoryView = {
  headline: string;
  lead: string | undefined;
  legend: HistoryLegend | undefined;
  rows: HistoryRowView[];
  foot: boolean;
};

/**
 * Everything the History draws for one render. `buildTimeline` and `orderRecords` give the same
 * order, so they are paired by position (31.1). Pure: no react, no mutation of the inputs.
 */
export const buildHistoryView = (
  history: readonly HistoryRecord[],
  run: RunModel | undefined,
): HistoryView => {
  const timeline = buildTimeline(history);
  const ordered = orderRecords(history);
  const rows = ordered.map((record, index): HistoryRowView => {
    const runNumber = index + 1;
    const ids = record.newlyKilledIds;
    const previous = ordered[index - 1];
    const caughtSentence =
      runNumber === 1 ? firstRunSentence(ids.length) : sinceRunSentence(runNumber, ids.length);
    return {
      entry: timeline[index] as TimelineEntry,
      runNumber,
      time: record.time,
      commit: record.gitCommit,
      commitShort: record.gitCommit.slice(0, COMMIT_LENGTH),
      seals: buildSealStrip(record.coverageByCriterion),
      coverage: buildCoverageLine(record.coverageCounts, record.coverageByCriterion),
      result: buildResultLine(record.statusCounts),
      caughtSentence,
      guardedSentence:
        runNumber === 1
          ? undefined
          : newlyGuardedSentence(previous?.coverageByCriterion, record.coverageByCriterion),
      killedIds: ids.length === 0 || run === undefined ? [...ids] : orderKilledList(ids, run),
      isLong: ids.length > LONG_LIST_THRESHOLD,
    };
  });
  return {
    headline: historyHeadline(history),
    lead: historyLead(history),
    legend: buildHistoryLegend(history),
    rows,
    foot: wantsFoot(history),
  };
};
