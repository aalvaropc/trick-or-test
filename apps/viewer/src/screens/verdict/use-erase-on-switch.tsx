import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import type { RunOrigin } from "../../app/run-state.js";
import { DEMO_WAIT_MS, isPlainPress } from "../../app/screen-transition.js";
import { getReducedMotion } from "../../app/use-reduced-motion.js";
import { fetchDemoRun } from "../../loader/fetch-demo-run.js";
import { buildRunModel, type Mutant } from "../../loader/run-model.js";
import { diesOnSwitch } from "./dies-on-switch.js";

/** The activation of a link of the run switch held back until the Card's creature has erased. */
type Held = { link: HTMLAnchorElement; timer: ReturnType<typeof setTimeout> };

export type EraseOnSwitch = {
  /** True while the Card's creature erases, and after, until the page changes. */
  erase: boolean;
  onActivate: (event: MouseEvent<HTMLAnchorElement>, target: RunOrigin) => void;
  onErased: () => void;
};

/**
 * erase-on-switch Requirement 1. Holds back the activation of the other Run's link, loads that
 * Run, asks the Card's creature to erase WHEN its mutant dies between the two Runs, and then
 * activates the same link again, so the switch runs as it does without this hook.
 */
export function useEraseOnSwitch({
  origin,
  mutant,
}: {
  origin: RunOrigin | undefined;
  /** The mutant of the Card, absent WHEN the Verdict draws no Card. */
  mutant: Mutant | undefined;
}): EraseOnSwitch {
  const [erase, setErase] = useState(false);
  const held = useRef<Held | undefined>(undefined);
  const following = useRef(false);

  const forget = useCallback((): Held | undefined => {
    const job = held.current;
    if (job !== undefined) clearTimeout(job.timer);
    held.current = undefined;
    return job;
  }, []);

  // 1.3: the Follow-up. `click()` is a plain activation, so run-context starts its Screen
  // transition (bestiary-story 50.11) and the link's default action changes the address.
  const follow = useCallback(
    (job: Held): void => {
      if (held.current !== job) return;
      forget();
      following.current = true;
      try {
        job.link.click();
      } finally {
        following.current = false;
      }
    },
    [forget],
  );

  // 1.11: leaving the Verdict by any other link drops the held switch.
  useEffect(
    () => () => {
      forget();
    },
    [forget],
  );

  const onActivate = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, target: RunOrigin): void => {
      // 1.12: another button or a modifier key is left as it is, and keeps a hold as it is.
      if (following.current || !isPlainPress(event)) return;
      // 1.11: a second activation during the hold is followed at once.
      if (forget() !== undefined) return;
      if (origin === undefined || target === origin) return;
      if (mutant === undefined || mutant.state !== "survivor") return;
      if (getReducedMotion()) return;
      event.preventDefault();
      const link = event.currentTarget;
      // 1.6: a Run that has not loaded within the wait of 50.13 is not waited for.
      const job: Held = { link, timer: setTimeout(() => follow(job), DEMO_WAIT_MS) };
      held.current = job;
      void fetchDemoRun(target).then((result) => {
        if (held.current !== job) return;
        if (result.ok && diesOnSwitch(mutant, buildRunModel(result.value).mutants)) {
          clearTimeout(job.timer);
          setErase(true);
          return;
        }
        follow(job);
      });
    },
    [origin, mutant, forget, follow],
  );

  const onErased = useCallback((): void => {
    const job = held.current;
    if (job !== undefined) follow(job);
  }, [follow]);

  return { erase, onActivate, onErased };
}
