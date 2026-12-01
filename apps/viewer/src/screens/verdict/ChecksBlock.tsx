import type { RunModel } from "../../loader/run-model.js";
import { buildChecks } from "./checks.js";

/** The block "checks" (Requirement 16.1 to 16.5). Nothing is drawn without mutantCounts. */
export function ChecksBlock({ model }: { model: RunModel }) {
  const band = buildChecks(model.verdict?.mutantCounts);
  if (band === undefined) return null;
  return (
    <section className="checks">
      <h2 className="verdict__block-heading">{band.heading}</h2>
      <p className="verdict__block-line">
        A planted bug is one small change made to the code on purpose, built from one promise of the
        spec.
      </p>
      <ol className="checks__band">
        {band.numbers.map((item, index) => (
          <li key={item.caption}>
            {index > 0 ? (
              <span className="checks__arrow" aria-hidden="true">
                →
              </span>
            ) : null}
            <span className="checks__number">{item.value}</span>
            <span className="checks__caption">{item.caption}</span>
          </li>
        ))}
      </ol>
      <p className="checks__note">
        A bug that fails a check is listed apart and is not counted. The engine runs these checks
        without an LLM.
      </p>
    </section>
  );
}
