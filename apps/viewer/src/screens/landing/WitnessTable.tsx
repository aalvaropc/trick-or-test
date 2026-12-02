import type { WitnessRow } from "../landing-witness.js";

/** The table of answers: one row for each key of the expected value (Requirement 5, criterion 2). */
export function WitnessTable({ rows }: { rows: readonly WitnessRow[] }) {
  return (
    <table className="witness__table">
      <thead>
        <tr>
          <th scope="col">Field</th>
          <th scope="col">Spec says</th>
          <th scope="col">Bug gives</th>
          <th scope="col" className="witness__differs">
            <span className="visually-hidden">Differs</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.field}>
            <th scope="row">
              <code>{row.field}</code>
            </th>
            <td>
              <code>{row.spec}</code>
            </td>
            <td data-differs={row.differs}>
              <code>{row.bug}</code>
            </td>
            <td className="witness__differs">{row.differs ? "≠" : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
