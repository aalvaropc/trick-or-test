import { computeCoverageView } from "../../bestiary/coverage.js";
import type { RunModel } from "../../loader/run-model.js";
import { promiseHeading, promiseLegend } from "./promise-groups.js";
import { SEAL_KIND, SealDrawing, SealGrid } from "./SealGrid.js";

/** The block "promises" (Requirement 16.6 to 16.14): heading, line, legend and the groups. */
export function PromisesBlock({ model }: { model: RunModel }) {
  const entries = computeCoverageView(model);
  if (entries.length === 0) return null;
  return (
    <section className="promises">
      <h2 className="verdict__block-heading">{promiseHeading(entries.length)}</h2>
      <p className="verdict__block-line">
        A seal is the state of one promise. Open a requirement to read its promises and why any was
        set aside.
      </p>
      <ul className="promises__legend">
        {promiseLegend(entries).map((item) => (
          <li key={item.status}>
            <SealDrawing kind={SEAL_KIND[item.status].kind} />
            <p className="promises__legend-text">{`${item.count} ${item.text}`}</p>
          </li>
        ))}
      </ul>
      <SealGrid model={model} />
    </section>
  );
}
