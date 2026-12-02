import { ChangeBox } from "./ChangeBox.js";
import { SameLineStrays } from "./SameLineStrays.js";
import type { AutopsyView } from "./specimen-view.js";

/** The section "The bug" (24.1): the description, the Change box and the Same-line strays. */
export function TheBug({ view }: { view: AutopsyView }) {
  return (
    <section className="specimen__section" aria-labelledby="specimen-bug">
      <h2 id="specimen-bug">The bug</h2>
      {view.description === undefined ? null : (
        <p className="specimen__description">{view.description}</p>
      )}
      <ChangeBox box={view.changeBox} />
      {view.strayNote === undefined ? null : (
        <SameLineStrays note={view.strayNote} rows={view.sameLineStrays} />
      )}
    </section>
  );
}
