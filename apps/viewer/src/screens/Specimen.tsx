import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRun } from "../app/run-context.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import {
  getReducedMotion,
  getServerReducedMotion,
  subscribeReducedMotion,
} from "../app/use-reduced-motion.js";
import { AutopsyPlate } from "./specimen/AutopsyPlate.js";
import { BUG_NOT_FOUND } from "./specimen/autopsy-headline.js";
import { Breadcrumb } from "./specimen/Breadcrumb.js";
import { CaughtBy } from "./specimen/CaughtBy.js";
import { ClaimTests } from "./specimen/ClaimTests.js";
import { CoveredBy } from "./specimen/CoveredBy.js";
import { buildAutopsyView } from "./specimen/specimen-view.js";
import { TheBug } from "./specimen/TheBug.js";
import { ThePromise } from "./specimen/ThePromise.js";
import { TheProof } from "./specimen/TheProof.js";
import { trackEyes } from "./specimen/use-eye-tracking.js";
import { RunLine } from "./verdict/RunLine.js";
import { runLineParts } from "./verdict/run-line.js";

function Foot() {
  return (
    <p className="specimen__foot">
      <a href="#/verdict">Back to the verdict</a>
    </p>
  );
}

/** The Autopsy screen: one Bug in detail (Requirements 22 to 26). */
export function Specimen({ mutantId }: { mutantId: string }) {
  const { run } = useRun();
  const view = run === undefined ? undefined : buildAutopsyView(run, mutantId);
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const creatureBox = useRef<HTMLDivElement>(null);
  const hasCreature = view?.creatureState !== undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: hasCreature re-attaches the tracking once the creature box exists
  useEffect(() => {
    const box = creatureBox.current;
    if (box === null) return;
    return trackEyes(box, reduced);
  }, [reduced, hasCreature]);

  if (run === undefined || view === undefined) {
    return (
      <ScreenFrame screen="specimen" title={BUG_NOT_FOUND}>
        <p>
          {run === undefined
            ? "no run is loaded."
            : `No bug with the id "${mutantId}" is in this run.`}
        </p>
        <Foot />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      screen="specimen"
      title={view.headline}
      eyebrow={<Breadcrumb items={view.breadcrumb} />}
      intro={<RunLine parts={runLineParts(run.verdict)} />}
    >
      <div className="specimen__layout">
        <div className="specimen__plate-column">
          <AutopsyPlate
            species={view.mutant.species}
            seed={view.mutant.id}
            state={view.creatureState}
            mutant={view.mutant}
            view={view.plate}
            creatureRef={creatureBox}
          />
        </div>
        <div className="specimen__body">
          {view.promise === undefined ? null : <ThePromise view={view.promise} />}
          <TheBug view={view} />
          {view.proof === undefined ? null : <TheProof view={view.proof} />}
          {view.claimTests === undefined ? null : (
            <ClaimTests heading={view.claimTests.heading} rows={view.claimTests.rows} />
          )}
          {view.caughtBy === undefined ? null : <CaughtBy view={view.caughtBy} />}
          {view.coveredBy === undefined ? null : <CoveredBy view={view.coveredBy} />}
        </div>
      </div>
      <Foot />
    </ScreenFrame>
  );
}
