import { Fragment } from "react";
import type { ClaimTestView } from "./claim-tests.js";

/** The words of a Test kind: "property test" or "example test". */
export const testKindText = (kind: string | undefined): string | undefined =>
  kind === "property" ? "property test" : kind === "example" ? "example test" : undefined;

function ClaimIds({ row }: { row: ClaimTestView }) {
  return (
    <p className="specimen__claim-ids">
      Its note names{" "}
      {row.claimedIds.map((id, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same id can repeat in one note
        <Fragment key={`${id}-${i}`}>
          {i === 0 ? null : ", "}
          {i === row.highlightIndex ? (
            <code className="specimen__claim-id">{id}</code>
          ) : (
            <code>{id}</code>
          )}
        </Fragment>
      ))}
    </p>
  );
}

function TestBox({ row }: { row: ClaimTestView }) {
  const label = testKindText(row.kind);
  const head =
    row.file === undefined ? label : label === undefined ? row.file : `${row.file} · ${label}`;
  return (
    <li className="specimen__test-box">
      {head === undefined ? null : <p className="specimen__test-file">{head}</p>}
      <p className="specimen__test-name">
        <code>{row.name}</code>
      </p>
      <ClaimIds row={row} />
      <p className="specimen__claim-sentence" data-outcome={row.claimSentence.kind}>
        {row.claimSentence.text}
      </p>
      {row.bugSentence === undefined ? null : (
        <p className="specimen__claim-note">{row.bugSentence}</p>
      )}
      {row.othersSentence === undefined ? null : (
        <p className="specimen__claim-note">{row.othersSentence}</p>
      )}
    </li>
  );
}

/** The section "Tests that say they check it" (26.1 to 26.4). */
export function ClaimTests({ heading, rows }: { heading: string; rows: ClaimTestView[] }) {
  return (
    <section className="specimen__section" aria-labelledby="specimen-claims">
      <h2 id="specimen-claims">Tests that say they check it</h2>
      <p className="specimen__claim-intro">{heading}</p>
      <ul className="specimen__test-boxes">
        {rows.map((row) => (
          <TestBox key={`${row.file ?? ""}::${row.name}`} row={row} />
        ))}
      </ul>
    </section>
  );
}
