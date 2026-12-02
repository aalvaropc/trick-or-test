import { useMemo, useState } from "react";
import { useRun } from "../app/run-context.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import { screenTitle } from "../app/screen-title.js";
import { computeStateCounts } from "../bestiary/counts.js";
import { mutantHash } from "../bestiary/mutant-hash.js";
import { caughtByText } from "../plain-view/caught-by.js";
import { buildRows, type ColumnId } from "../plain-view/columns.js";
import { kindOfChangeText } from "../plain-view/kind-of-change.js";
import { type SortDirection, sortRows } from "../plain-view/sort.js";
import { INITIAL_SORT } from "../plain-view/sort-state.js";
import { type StateCellView, stateCellView } from "../plain-view/state-cell.js";

type View = { id: ColumnId; label: string };

/** Seven columns (33.5): file and line share one column, sorted by file. */
const VIEW_COLUMNS: readonly View[] = [
  { id: "id", label: "Bug" },
  { id: "species", label: "Kind of change" },
  { id: "state", label: "Result" },
  { id: "status", label: "Status" },
  { id: "requirement", label: "Promise" },
  { id: "file", label: "File and line" },
  { id: "killClass", label: "Caught by" },
];

const LEAD =
  "The same run as one table: every planted bug and every stray, one per row. Select a column header to sort.";

const COUNT_LABELS = [
  ["survivor", "survived"],
  ["killed", "killed"],
  ["in-the-dark", "no test runs this code"],
  ["ghost", "ghost, not counted"],
  ["not-counted", "not counted"],
] as const;

function StateCell({ view }: { view: StateCellView }) {
  if (view.kind === "plain") return <>{view.text}</>;
  return (
    <details>
      <summary>{view.text}</summary>
      <ul>
        {view.names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </details>
  );
}

/** Plain view (9): the same data as one sortable table, with no creature and no motion. */
export function PlainView() {
  const { run } = useRun();
  const [sort, setSort] = useState<{ column: ColumnId; direction: SortDirection } | undefined>(
    () => INITIAL_SORT,
  );

  const rows = useMemo(() => {
    if (run === undefined) return [];
    const built = buildRows(run);
    return sort === undefined ? built : sortRows(built, sort.column, sort.direction);
  }, [run, sort]);

  const killingTests = useMemo(
    () => new Map((run?.mutants ?? []).map((m) => [m.id, m.verdictEntry?.killingTests] as const)),
    [run],
  );

  const activate = (column: ColumnId) =>
    setSort((current) =>
      current?.column === column
        ? { column, direction: current.direction === "ascending" ? "descending" : "ascending" }
        : { column, direction: "ascending" },
    );

  if (run === undefined) {
    return (
      <ScreenFrame screen="plain" title={screenTitle("plain", {})}>
        <p>no run is loaded</p>
      </ScreenFrame>
    );
  }

  const counts = computeStateCounts(run);

  return (
    <ScreenFrame screen="plain" title={screenTitle("plain", { run })}>
      <p className="plain__lead">{LEAD}</p>
      <dl className="state-counts">
        {COUNT_LABELS.map(([state, label]) => (
          <div key={state}>
            <dt>{label}</dt>
            <dd data-testid={`count-${state}`}>{counts[state]}</dd>
          </div>
        ))}
      </dl>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {VIEW_COLUMNS.map((c) => {
                const direction = sort?.column === c.id ? sort.direction : undefined;
                return (
                  <th key={c.id} scope="col" aria-sort={direction}>
                    <button type="button" onClick={() => activate(c.id)}>
                      {c.label}
                      {direction === undefined ? null : <span> {direction}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={VIEW_COLUMNS.length}>this run has no bugs</td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.mutantId}>
                  <td>
                    <a href={mutantHash(r.mutantId)}>{r.mutantId}</a>
                  </td>
                  <td>{kindOfChangeText(r.species)}</td>
                  <td
                    data-state={
                      r.stateLabel === "survived"
                        ? "survivor"
                        : r.stateLabel === "no test runs this code"
                          ? "in-the-dark"
                          : "other"
                    }
                  >
                    <StateCell view={stateCellView(r, killingTests.get(r.mutantId))} />
                  </td>
                  <td>{r.status}</td>
                  <td>{r.requirement ?? ""}</td>
                  <td>{`${r.file}:${r.line}`}</td>
                  <td>{caughtByText(r.killClass)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </ScreenFrame>
  );
}
