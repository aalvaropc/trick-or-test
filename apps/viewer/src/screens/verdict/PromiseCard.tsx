import { Creature } from "../../bestiary/Creature.js";
import type { RunModel } from "../../loader/run-model.js";
import { CriterionText } from "../../text/InlineCode.js";
import { type CardChoice, type CardProof, cardView } from "./card.js";
import { SealDrawing } from "./SealGrid.js";

function Proof({ proof }: { proof: CardProof }) {
  if (proof.kind === "text") {
    return (
      <>
        <p className="verdict__proof-line">
          <span className="verdict__proof-label">Spec says</span> {proof.spec}
        </p>
        <p className="verdict__proof-line">
          <span className="verdict__proof-label">Bug gives</span>{" "}
          <span className="verdict__proof-bug">{proof.bug}</span>
        </p>
      </>
    );
  }
  return (
    <table className="verdict__proof">
      <thead>
        <tr>
          <th scope="col">Field</th>
          <th scope="col">Spec says</th>
          <th scope="col">Bug gives</th>
        </tr>
      </thead>
      <tbody>
        {proof.rows.map((row, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are static and field names may repeat
          <tr key={`${row.field}-${index}`}>
            <th scope="row">{row.field}</th>
            <td>{row.spec}</td>
            <td className="verdict__proof-bug">{row.bug}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The Card of one promise (Requirement 15). It draws nothing without a choice (case 3), and each
 * part only when its source exists.
 */
export function PromiseCard({
  model,
  choice,
  erase,
  onErased,
}: {
  model: RunModel;
  choice: CardChoice | undefined;
  /** erase-on-switch 1.2, 1.7: asks the Card's creature, and no other, to erase to bones. */
  erase?: boolean | undefined;
  onErased?: (() => void) | undefined;
}) {
  if (choice === undefined) return null;
  const view = cardView(model, choice);
  const { mutant, entry } = choice;
  return (
    <article className="verdict__card" aria-label={`Promise ${entry.criterion}`}>
      <div className="verdict__card-plate">
        <div className="specimen__plate">
          <Creature
            species={mutant.species}
            seed={mutant.id}
            state={view.state}
            mutant={mutant}
            place="specimenPlate"
            erase={erase}
            onErased={onErased}
          />
        </div>
        <p className="verdict__card-state">
          {mutant.species} ·{" "}
          <span className="verdict__card-state-word" data-state={view.state}>
            {view.stateWord}
          </span>
        </p>
        <a className="button button--primary verdict__card-cta" href={view.autopsyHash}>
          Open the autopsy
        </a>
      </div>
      <div className="verdict__card-body">
        <p className="verdict__card-head">
          <SealDrawing kind={view.sealStatus === "guarded" ? "closed" : "cracked"} />
          <span className="verdict__card-id" data-status={view.sealStatus}>
            {view.idText}
          </span>
          <span className="verdict__card-req">{view.requirement}</span>
        </p>
        {view.note === undefined ? null : <p className="verdict__card-note">{view.note}</p>}
        {view.criterionText === undefined ? null : (
          <p className="verdict__card-text">
            <CriterionText text={view.criterionText} />
          </p>
        )}
        <dl className="verdict__card-facts">
          <div className="verdict__card-fact">
            <dt>The bug</dt>
            <dd>
              {view.bug === undefined ? null : <p className="verdict__card-bug">{view.bug}</p>}
              <p className="verdict__card-where">{view.where}</p>
            </dd>
          </div>
          {view.proof === undefined ? null : (
            <div className="verdict__card-fact">
              <dt>The proof</dt>
              <dd>
                <Proof proof={view.proof} />
              </dd>
            </div>
          )}
          {view.failed === undefined ? null : (
            <div className="verdict__card-fact">
              <dt>Tests that failed</dt>
              <dd className="verdict__card-failed" data-tone={view.failed.tone}>
                {view.failed.text}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </article>
  );
}
