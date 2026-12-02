import type { Ref } from "react";
import type { Species } from "trick-or-test/report";
import { Creature } from "../../bestiary/Creature.js";
import type { CreatureMutant } from "../../bestiary/creature.js";
import type { CreatureState } from "../../bestiary/state.js";
import { SealDrawing } from "../verdict/SealGrid.js";
import type { PlateView } from "./autopsy-plate.js";

/** The plate of the Autopsy (23.1 to 23.4, 23.7): creature, caption, Seal and count. */
export function AutopsyPlate({
  species,
  seed,
  state,
  mutant,
  view,
  creatureRef,
}: {
  species: Species;
  seed: string;
  state: CreatureState | undefined;
  mutant: CreatureMutant;
  view: PlateView;
  creatureRef: Ref<HTMLDivElement>;
}) {
  return (
    <figure className="specimen__plate">
      <div className="specimen__creature" ref={creatureRef}>
        {state === undefined ? null : (
          <div className="specimen__creature-inner">
            <Creature
              species={species}
              seed={seed}
              state={state}
              mutant={mutant}
              place="specimenPlate"
            />
          </div>
        )}
      </div>
      <figcaption className="specimen__caption" data-state={view.state}>
        {view.caption}
      </figcaption>
      {view.seal === undefined ? null : (
        <p className="specimen__seal-line">
          <SealDrawing kind={view.seal.kind} />
          <span className="specimen__seal-text" data-status={view.seal.kind}>
            {view.seal.text}
          </span>
        </p>
      )}
      {view.failedCount === undefined ? null : (
        <p className="specimen__failed-count">{view.failedCount.text}</p>
      )}
    </figure>
  );
}
