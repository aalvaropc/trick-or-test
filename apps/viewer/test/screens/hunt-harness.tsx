import { render } from "@testing-library/react";
import { useEffect } from "react";
import type { HistoryRecord } from "trick-or-test/report";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Hunt, type LockLogEntry } from "../../src/screens/Hunt.js";
import { fixtureRun } from "./verdict-harness.js";

export { demoRun, fixtureRun, textBlocks } from "./verdict-harness.js";

type Entry = { criterion: string; status: string };

/** A record of the fixture with the fields that a row of the History reads added. */
export const withCoverage = (
  record: HistoryRecord,
  byCriterion: Entry[] | undefined,
  counts?: Record<string, number>,
): HistoryRecord =>
  ({
    ...record,
    ...(byCriterion === undefined ? {} : { coverageByCriterion: byCriterion }),
    ...(counts === undefined ? {} : { coverageCounts: counts }),
  }) as unknown as HistoryRecord;

/** The four records of the fixture, each with a hand-written coverage list. */
export const richHistory = (model: RunModel): HistoryRecord[] => {
  const h = model.history;
  const open = [
    { criterion: "1.1", status: "unguarded" },
    { criterion: "1.2", status: "unguarded" },
    { criterion: "2.1", status: "unattacked" },
    { criterion: "3.1", status: "skipped" },
  ];
  const one = [{ ...open[0], status: "guarded" }, ...open.slice(1)] as Entry[];
  const all = [
    { criterion: "1.1", status: "guarded" },
    { criterion: "1.2", status: "guarded" },
    open[2],
    open[3],
  ] as Entry[];
  const c = (guarded: number, unguarded: number) => ({
    guarded,
    unguarded,
    unattacked: 1,
    skipped: 1,
  });
  return [
    withCoverage(h[0] as HistoryRecord, open, c(0, 2)),
    withCoverage(h[1] as HistoryRecord, open, c(0, 2)),
    withCoverage(h[2] as HistoryRecord, one, c(1, 1)),
    withCoverage(h[3] as HistoryRecord, all, c(2, 0)),
  ];
};

export const withHistory = (model: RunModel, history: HistoryRecord[]): RunModel => ({
  ...model,
  history,
});

export const richRun = (): RunModel => {
  const model = fixtureRun();
  return withHistory(model, richHistory(model));
};

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

/** Renders the History with the run open, or with no run when `model` is undefined. */
export const renderHunt = (model: RunModel | undefined, lockLog?: readonly LockLogEntry[]) =>
  render(
    <RunProvider>
      {model === undefined ? null : <Loader model={model} />}
      {lockLog === undefined ? <Hunt /> : <Hunt lockLog={lockLog} />}
    </RunProvider>,
  );

/** A copy of one record with `n` newly killed ids (the first ones are real mutants). */
export const withKilled = (record: HistoryRecord, ids: string[]): HistoryRecord =>
  ({ ...record, newlyKilledIds: ids }) as unknown as HistoryRecord;
