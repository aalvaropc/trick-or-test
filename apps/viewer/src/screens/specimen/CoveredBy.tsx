import type { CoveredByView } from "./covered-by.js";

/** The section "Tests that ran this code and passed" (26.9). */
export function CoveredBy({ view }: { view: CoveredByView }) {
  return (
    <section className="specimen__section" aria-labelledby="specimen-covered">
      <h2 id="specimen-covered">Tests that ran this code and passed</h2>
      <ul className="specimen__test-list">
        {view.names.map((name) => (
          <li className="specimen__test-row" key={name}>
            <code className="specimen__test-code">{name}</code>
          </li>
        ))}
      </ul>
      {view.hiddenSentence === undefined ? null : (
        <p className="specimen__hidden-note">{view.hiddenSentence}</p>
      )}
    </section>
  );
}
