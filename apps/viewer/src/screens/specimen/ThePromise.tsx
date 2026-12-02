import { CriterionText } from "../../text/InlineCode.js";
import type { PromiseView } from "./autopsy-promise.js";

/** The section "The promise" (23.6). The id stands alone in its own element. */
export function ThePromise({ view }: { view: PromiseView }) {
  const rest = view.line.slice(view.id.length);
  return (
    <section className="specimen__section" aria-labelledby="specimen-promise">
      <h2 id="specimen-promise">The promise</h2>
      <p className="specimen__promise-line">
        <span className="specimen__promise-id">{view.id}</span>
        {rest}
      </p>
      <blockquote className="specimen__promise">
        <CriterionText text={view.criterionText} />
      </blockquote>
    </section>
  );
}
