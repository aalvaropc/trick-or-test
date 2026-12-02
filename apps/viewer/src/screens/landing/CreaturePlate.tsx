import { useEffect, useRef, useState } from "react";
import { Creature } from "../../bestiary/Creature.js";
import type { CreatureMutant } from "../../bestiary/creature.js";
import type { CreatureState } from "../../bestiary/state.js";
import { plateCaption, type Step } from "../landing-text.js";
import { creatureDrawnThisVisit, markCreatureDrawn } from "./visit.js";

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
  const [appear, setAppear] = useState(() => !creatureDrawnThisVisit());
  const [firstStep] = useState(step);
  const plate = useRef<HTMLElement>(null);

  // The Appearance belongs to the first Step this plate shows (51.2).
  if (appear && step !== firstStep) setAppear(false);

  useEffect(() => {
    if (plate.current?.querySelector("svg") === null) setAppear(false);
    else markCreatureDrawn();
  });

  return (
    <figure className="replay__plate" ref={plate}>
      <div className="replay__plate-inner">
        <Creature
          key={step}
          species={species as Parameters<typeof Creature>[0]["species"]}
          seed={seed}
          state={STATE_OF[step]}
          mutant={mutant}
          place="specimenPlate"
          closedEyeSurvivor={step === "broken"}
          motion={appear && step === firstStep ? "appear" : undefined}
        />
      </div>
      <figcaption className="replay__plate-caption">
        {plateCaption(species, criterionId)}
      </figcaption>
    </figure>
  );
}
