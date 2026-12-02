import type { SameLineStray } from "./same-line-strays.js";

/** The sentence and the rows of 24.9 and 24.10. A row draws no creature. */
export function SameLineStrays({ note, rows }: { note: string; rows: readonly SameLineStray[] }) {
  return (
    <>
      <p className="specimen__same-line-sentence">{note}</p>
      {rows.length === 0 ? null : (
        <ul className="specimen__same-line">
          {rows.map((row) => (
            <li className="specimen__same-line-row" key={row.href}>
              <code className="specimen__same-line-text">{row.line.text}</code>
              <p className="specimen__same-line-state">{`${row.species} · ${row.stateLabel}`}</p>
              <a href={row.href}>Open the autopsy</a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
