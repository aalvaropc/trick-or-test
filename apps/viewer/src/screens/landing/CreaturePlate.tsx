import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readMotionMs } from "../../app/motion-tokens.js";
import {
  getReducedMotion,
  getServerReducedMotion,
  subscribeReducedMotion,
} from "../../app/use-reduced-motion.js";
import { Creature } from "../../bestiary/Creature.js";
import type { CreatureMutant } from "../../bestiary/creature.js";
import type { CreatureState } from "../../bestiary/state.js";
import { plateCaption, type Step } from "../landing-text.js";
import { trackEyes } from "../specimen/use-eye-tracking.js";
import { plateChange } from "./plate-change.js";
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

/** The Outgoing drawing that stays for the length of one forward Step motion (52.5). */
type Outgoing = { step: Step; kind: "wake" | "decay"; ms: number };

/**
 * One creature on the specimen plate. `key={step}` remounts it, so a Step change starts no erase
 * animation (2.8). On a forward change with a duration above 0 the previous creature stays,
 * hidden from assistive technology, until a timer of that duration removes it (52.5, 52.8).
 */
export function CreaturePlate({ step, species, seed, mutant, criterionId }: CreaturePlateProps) {
  const [appear, setAppear] = useState(() => !creatureDrawnThisVisit());
  const [firstStep] = useState(step);
  const [previous, setPrevious] = useState(step);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const plate = useRef<HTMLElement>(null);
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );

  // The Appearance belongs to the first Step this plate shows (51.2).
  if (appear && step !== firstStep) setAppear(false);

  // A new change drops the earlier Outgoing drawing at once, then follows its own rules (52.8).
  if (previous !== step) {
    setPrevious(step);
    const kind = plateChange(previous, step);
    const ms = kind === "none" ? 0 : readMotionMs("--motion-step", document);
    setOutgoing(kind !== "none" && ms > 0 ? { step: previous, kind, ms } : null);
  }

  useEffect(() => {
    if (plate.current?.querySelector("svg") === null) setAppear(false);
    else markCreatureDrawn();
  });

  // On Unnoticed the lit eyes of the drawing shown follow the pointer, never those of the
  // Outgoing drawing (landing-eyes 1.1, 1.3). The cleanup removes the listener and the
  // transforms when the Step changes and on unmount (1.5); reduced motion attaches nothing (1.6).
  useEffect(() => {
    if (step !== "unnoticed") return;
    const drawing = plate.current?.querySelector(".replay__plate-inner > .creature svg");
    if (!drawing) return;
    return trackEyes(drawing, reduced);
  }, [step, reduced]);

  // The cleanup clears the timer on a new change and on unmount.
  useEffect(() => {
    if (outgoing === null) return;
    const timer = setTimeout(() => setOutgoing(null), outgoing.ms);
    return () => clearTimeout(timer);
  }, [outgoing]);

  const incomingMotion =
    outgoing !== null
      ? (`${outgoing.kind}-in` as const)
      : appear && step === firstStep
        ? "appear"
        : undefined;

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
          motion={incomingMotion}
        />
        {outgoing === null ? null : (
          <span key={`out-${outgoing.step}`} aria-hidden="true" className="replay__plate-outgoing">
            <Creature
              species={species as Parameters<typeof Creature>[0]["species"]}
              seed={seed}
              state={STATE_OF[outgoing.step]}
              mutant={mutant}
              place="specimenPlate"
              closedEyeSurvivor={outgoing.step === "broken"}
              motion={`${outgoing.kind}-out`}
            />
          </span>
        )}
      </div>
      <figcaption className="replay__plate-caption">
        {plateCaption(species, criterionId)}
      </figcaption>
    </figure>
  );
}
