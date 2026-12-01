import { Creature } from "../../bestiary/Creature.js";
import type { CreatureMutant } from "../../bestiary/creature.js";
import type { CreatureState } from "../../bestiary/state.js";
import { plateCaption, type Step } from "../landing-text.js";

export type CreaturePlateProps = {
  step: Step;
  species: string;
  seed: string;
  mutant: CreatureMutant;
  criterionId: string;
};

const STATE_OF: Record<Step, CreatureState> = {
  broken: "survivor",
  unnoticed: "survivor",
  caught: "killed",
};

/** One creature on the specimen plate. `key={step}` remounts it, so no Step change animates (2.8). */
export function CreaturePlate({ step, species, seed, mutant, criterionId }: CreaturePlateProps) {
  return (
    <figure className="replay__plate">
      <div className="replay__plate-inner">
        <Creature
          key={step}
          species={species as Parameters<typeof Creature>[0]["species"]}
          seed={seed}
          state={STATE_OF[step]}
          mutant={mutant}
          place="specimenPlate"
          closedEyeSurvivor={step === "broken"}
        />
      </div>
      <figcaption className="replay__plate-caption">
        {plateCaption(species, criterionId)}
      </figcaption>
    </figure>
  );
}
