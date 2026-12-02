import type { RunModel } from "../../loader/run-model.js";
import {
  buildClaimRows,
  claimsHeading,
  claimsLegend,
  claimsSentence,
  hasClaimBlock,
  OUTCOME_TEXT,
} from "./claims.js";

/** The block "claims" (Requirement 16.15 to 16.19). The marks are drawn by style rules only. */
export function ClaimsBlock({ model }: { model: RunModel }) {
  const counts = model.verdict?.claimCounts;
  if (counts === undefined || !hasClaimBlock(model)) return null;
  const rows = buildClaimRows(model.verdict?.baselineTests ?? []);
  const sentence = claimsSentence(counts);
  return (
    <section className="claims">
      <h2 className="verdict__block-heading">{claimsHeading(counts)}</h2>
      <p className="verdict__block-line">
        A claim is a note above a test that names the promises it validates.
      </p>
      {sentence === undefined ? null : <p className="claims__sentence">{sentence}</p>}
      <ul className="claims__legend">
        {claimsLegend(rows).map((item) => (
          <li key={item.outcome} data-outcome={item.outcome}>
            <span className="claim__mark" aria-hidden="true" />
            <p className="claims__legend-text">{item.text}</p>
          </li>
        ))}
      </ul>
      <ul className="claims__rows">
        {rows.map((row) => (
          <li className="claim" key={`${row.file ?? ""}::${row.name}`}>
            {row.file === undefined ? null : <p className="claim__file">{row.file}</p>}
            <p className="claim__name">{row.name}</p>
            <ul className="claim__marks">
              {row.claims.map((claim) => (
                <li
                  className="claim__item"
                  data-outcome={claim.outcome}
                  key={`${claim.criterion}-${claim.outcome}`}
                >
                  <span className="claim__mark" aria-hidden="true" />
                  <span className="claim__id">{claim.criterion}</span>{" "}
                  <span className="claim__outcome">{OUTCOME_TEXT[claim.outcome]}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
