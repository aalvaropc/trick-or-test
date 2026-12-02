import { testKindText } from "./ClaimTests.js";
import type { CaughtByNoNames, CaughtByView } from "./caught-by.js";

function Names({ view }: { view: CaughtByView }) {
  return (
    <>
      {view.sentence === undefined ? null : (
        <p className="specimen__caught-sentence">{view.sentence}</p>
      )}
      {view.groups.map((group) => (
        <div className="specimen__caught-group" key={group.file ?? group.tests[0]?.name}>
          <p className="specimen__test-file">{group.text}</p>
          <ul className="specimen__test-list">
            {group.tests.map((test) => {
              const kind = testKindText(test.kind);
              return (
                <li className="specimen__test-row" key={test.name}>
                  <code className="specimen__test-code">{test.name}</code>
                  {kind === undefined ? null : <code className="specimen__test-kind">{kind}</code>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {view.hiddenSentence === undefined ? null : (
        <p className="specimen__hidden-note">{view.hiddenSentence}</p>
      )}
      {view.killClassSentence === undefined ? null : (
        <p className="specimen__kill-class-note">{view.killClassSentence}</p>
      )}
    </>
  );
}

/** The section "What caught it" (26.5 to 26.8, 26.12). */
export function CaughtBy({ view }: { view: CaughtByView | CaughtByNoNames }) {
  return (
    <section className="specimen__section" aria-labelledby="specimen-caught">
      <h2 id="specimen-caught">What caught it</h2>
      {view.kind === "no-names" ? (
        <p className="specimen__no-names">{view.text}</p>
      ) : (
        <Names view={view} />
      )}
    </section>
  );
}
