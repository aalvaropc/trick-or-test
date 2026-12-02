import { WitnessInput } from "../landing/WitnessInput.js";
import { WitnessTable } from "../landing/WitnessTable.js";
import type { ProofView } from "./autopsy-proof.js";

/** The section "The proof" (25.1): the input, the answers and the confirmation sentence. */
export function TheProof({ view }: { view: ProofView }) {
  return (
    <section className="specimen__section" aria-labelledby="specimen-proof">
      <h2 id="specimen-proof">The proof</h2>
      <p className="specimen__proof-opening">One input, two answers.</p>
      <div className="specimen__proof-columns">
        <WitnessInput call={view.input.call} />
        {view.kind === "table" ? (
          <WitnessTable rows={view.rows} />
        ) : (
          <div className="witness__answers">
            <p className="witness__answer">
              <span className="witness__label">Spec says</span> <code>{view.spec}</code>
            </p>
            {view.bug === undefined ? null : (
              <p className="witness__answer">
                <span className="witness__label">Bug gives</span> <code>{view.bug}</code>
              </p>
            )}
          </div>
        )}
        <p className="witness__note">
          The spec's answer was confirmed by running the original code.
        </p>
      </div>
    </section>
  );
}
