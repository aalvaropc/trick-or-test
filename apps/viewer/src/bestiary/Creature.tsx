import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Species } from "trick-or-test/report";
import {
  getReducedMotion,
  getServerReducedMotion,
  subscribeReducedMotion,
} from "../app/use-reduced-motion.js";
import { type CreatureMutant, creature } from "./creature.js";
import { CREATURE_SIZES, type CreaturePlace } from "./creature-sizes.js";
import type { CreatureState } from "./state.js";
import { whenErased } from "./when-erased.js";
import { withSize } from "./with-size.js";

export type CreatureProps = {
  species: Species;
  seed: string;
  state: CreatureState;
  mutant: CreatureMutant;
  place: CreaturePlace;
  closedEyeSurvivor?: boolean | undefined;
  /** False draws no glyph (62.4). Absent: the output is unchanged. */
  glyph?: boolean | undefined;
  /** One motion class, `creature--<motion>`. Absent: the output is unchanged. */
  motion?: "appear" | "wake-in" | "wake-out" | "decay-in" | "decay-out" | undefined;
  /**
   * True asks for the erase to bones on a creature whose state does not change (erase-on-switch
   * 1.2). The class stays until this turns false or the creature unmounts, so the last frame
   * holds (1.4). Absent: the output and the behaviour are unchanged.
   */
  erase?: boolean | undefined;
  /** Called once when the erase that `erase` asked for has ended, or at once when it cannot run (1.5, 1.8, 1.9). */
  onErased?: (() => void) | undefined;
};

/** Length of the erase animation; keep equal to the duration in styles/motion.css (10.8). */
const ERASE_MS = 600;

/** True while any creature is erasing: at most one animation runs at a time (10.8). */
let animationRunning = false;

/**
 * Draws one creature. The only markup injected is the string returned by
 * `creature()` in this render, which escapes every value it embeds.
 */
export function Creature({
  species,
  seed,
  state,
  mutant,
  place,
  closedEyeSurvivor,
  glyph,
  motion,
  erase,
  onErased,
}: CreatureProps) {
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const [erasing, setErasing] = useState(false);
  const [held, setHeld] = useState(false);
  const previous = useRef(state);
  const span = useRef<HTMLSpanElement>(null);
  const ended = useRef(onErased);
  ended.current = onErased;

  // erase-on-switch 1.2, 1.8, 1.9: the asked erase respects the flag and reduced motion.
  useEffect(() => {
    if (erase !== true) return;
    if (reduced || animationRunning) {
      ended.current?.();
      return;
    }
    animationRunning = true;
    setHeld(true);
    return () => {
      animationRunning = false;
      setHeld(false);
    };
  }, [erase, reduced]);

  // erase-on-switch 1.3, 1.5: the end comes from the style sheet's own animation.
  useEffect(() => {
    const root = span.current;
    if (!held || root === null) return;
    let live = true;
    void whenErased(root).then(() => {
      if (live) ended.current?.();
    });
    return () => {
      live = false;
    };
  }, [held]);

  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (before === state || state !== "killed" || reduced || animationRunning) return;
    animationRunning = true;
    setErasing(true);
    const timer = setTimeout(() => {
      animationRunning = false;
      setErasing(false);
    }, ERASE_MS);
    return () => {
      clearTimeout(timer);
      animationRunning = false;
      setErasing(false);
    };
  }, [state, reduced]);

  const options = { closedEyeSurvivor, glyph };
  const base = (erasing || held) && !reduced ? "creature creature--erasing" : "creature";

  return (
    <span
      ref={span}
      className={motion === undefined ? base : `${base} creature--${motion}`}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the only value is the escaped string from creature() (12.9)
      dangerouslySetInnerHTML={{
        __html: withSize(
          creature(species, seed, state, mutant, CREATURE_SIZES[place], options),
          CREATURE_SIZES[place],
        ),
      }}
    />
  );
}
