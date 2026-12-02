import { useRun } from "../app/run-context.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import { CreatureLink } from "../bestiary/CreatureLink.js";
import type { TimelineEntry } from "../hunt/timeline.js";
import type { Mutant } from "../loader/run-model.js";
import { HistoryLegend } from "./hunt/HistoryLegend.js";
import { HistoryRow } from "./hunt/HistoryRow.js";
import { buildHistoryView, type HistoryRowView } from "./hunt/history-view.js";

/**
 * One blocked write attempt. Minimal local type: the Lock_Log format belongs to the
 * agent-guard spec.
 */
export type LockLogEntry = { time: string; file: string };

type Item =
  | { kind: "run"; at: number; entry: TimelineEntry }
  | { kind: "blocked"; at: number; entry: LockLogEntry };

/** Runs and blocked attempts by time ascending; on equal or unparseable times the input order is kept. */
function mergeItems(timeline: TimelineEntry[], lockLog: readonly LockLogEntry[]): Item[] {
  const items: Item[] = [
    ...timeline.map((entry): Item => ({ kind: "run", at: Date.parse(entry.time), entry })),
    ...lockLog.map((entry): Item => ({ kind: "blocked", at: Date.parse(entry.time), entry })),
  ];
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const d = a.item.at - b.item.at;
      return Number.isNaN(d) || d === 0 ? a.index - b.index : d;
    })
    .map(({ item }) => item);
}

/** A killed id that the run knows is a creature. Anything else is shown as text (8.5). */
function Killed({ id, mutant }: { id: string; mutant: Mutant | undefined }) {
  if (mutant === undefined || mutant.state === "not-counted") return <code>{id}</code>;
  return (
    <CreatureLink
      mutantId={id}
      species={mutant.species}
      state={mutant.state}
      mutant={mutant}
      place="huntEntry"
    />
  );
}

/**
 * History screen: the finding as the headline, a legend, one row per run oldest first, and a foot
 * (30.1 to 30.9, 31.1 to 31.13). It has no animation. An empty history list means that no
 * History_File was loaded, and no open Run counts as a Run with no Record.
 * Blocked write attempts from an optional Lock_Log sit on the timeline under the "blocked" label.
 */
export function Hunt({ lockLog = [] }: { lockLog?: readonly LockLogEntry[] }) {
  const { run } = useRun();
  const view = buildHistoryView(run?.history ?? [], run);
  const timeline = view.rows.map((row) => row.entry);
  const rowOf = new Map(view.rows.map((row) => [row.entry, row]));
  const mutants = new Map<string, Mutant>();
  for (const m of run?.mutants ?? []) mutants.set(m.id, m);
  const items = mergeItems(timeline, lockLog);

  return (
    <ScreenFrame screen="hunt" title={view.headline}>
      {timeline.length === 0 ? (
        <p>no history was loaded</p>
      ) : (
        <>
          {view.lead === undefined ? null : <p className="hunt__lead">{view.lead}</p>}
          {view.legend === undefined ? null : <HistoryLegend legend={view.legend} />}
          <ol className="hunt__timeline">
            {items.map((item, index) =>
              item.kind === "blocked" ? (
                <li
                  // Records can share a time, so the position is part of the key.
                  // biome-ignore lint/suspicious/noArrayIndexKey: a static list that is never reordered
                  key={`${index}-blocked-${item.entry.time}`}
                  className="hunt__blocked"
                >
                  <time dateTime={item.entry.time}>{item.entry.time}</time> <strong>blocked</strong>{" "}
                  <code>{item.entry.file}</code>
                </li>
              ) : (
                <HistoryRow
                  // biome-ignore lint/suspicious/noArrayIndexKey: a static list that is never reordered
                  key={`${index}-${item.entry.time}-${item.entry.gitCommit}`}
                  row={rowOf.get(item.entry) as HistoryRowView}
                  renderKilled={(id) => <Killed id={id} mutant={mutants.get(id)} />}
                />
              ),
            )}
          </ol>
          {view.foot ? (
            <footer className="hunt__foot">
              <p className="hunt__foot-note">
                A guarded promise means its planted bug was caught. It does not prove the promise.
              </p>
            </footer>
          ) : null}
        </>
      )}
    </ScreenFrame>
  );
}
