import { useRun } from "../app/run-context.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import { computeCoverageView } from "../bestiary/coverage.js";
import { buildTimeline } from "../hunt/timeline.js";
import type { RunModel } from "../loader/run-model.js";
import { ChecksBlock } from "./verdict/ChecksBlock.js";
import { ClaimsBlock } from "./verdict/ClaimsBlock.js";
import { chooseCard } from "./verdict/card.js";
import { Figures } from "./verdict/Figures.js";
import { buildFigures } from "./verdict/figures.js";
import { verdictHeadline } from "./verdict/headline-text.js";
import { Lead } from "./verdict/Lead.js";
import { leadSentences } from "./verdict/lead.js";
import { PromiseCard } from "./verdict/PromiseCard.js";
import { PromisesBlock } from "./verdict/PromisesBlock.js";
import { plantedCounts } from "./verdict/planted.js";
import { RunLine } from "./verdict/RunLine.js";
import { RunSwitch } from "./verdict/RunSwitch.js";
import { runLineParts } from "./verdict/run-line.js";
import { StraysBlock } from "./verdict/StraysBlock.js";
import { useEraseOnSwitch } from "./verdict/use-erase-on-switch.js";
import { VerdictFoot } from "./verdict/VerdictFoot.js";

const NO_VERDICT_TITLE = "Mutants that survived the tests";

function leadOf(run: RunModel): string[] {
  const verdict = run.verdict;
  if (verdict === undefined) return [];
  const seals = computeCoverageView(run);
  const baseline: unknown = verdict.baselineTests;
  return leadSentences({
    tests: Array.isArray(baseline) ? baseline.length : undefined,
    stryker: verdict.strykerCounts,
    planted: plantedCounts(run),
    unguarded: seals.filter((seal) => seal.status === "unguarded").length,
    coverage: seals.length,
  });
}

/**
 * Verdict screen (14.1 to 14.12, 19.2). It opens on the headline, the run line, the Lead and the
 * Figures. Without a Verdict_File a message says why and nothing else of the head is drawn.
 */
export function Verdict() {
  const { run, origin } = useRun();
  const title =
    run === undefined || run.verdict === undefined
      ? NO_VERDICT_TITLE
      : verdictHeadline(plantedCounts(run));
  const card =
    run === undefined || run.verdict === undefined
      ? undefined
      : chooseCard(computeCoverageView(run), run.mutants, buildTimeline(run.history));
  const death = useEraseOnSwitch({ origin, mutant: card?.mutant });
  return (
    <ScreenFrame screen="verdict" title={title}>
      {run === undefined ? (
        <p>no run is loaded</p>
      ) : (
        <>
          {run.verdict === undefined ? (
            <p>no verdict file was loaded</p>
          ) : (
            <>
              <div className="verdict__head">
                <RunLine parts={runLineParts(run.verdict)} />
                <RunSwitch origin={origin} onActivate={death.onActivate} />
              </div>
              <div className="verdict__area" data-card={card === undefined ? undefined : "true"}>
                <PromiseCard
                  model={run}
                  choice={card}
                  erase={death.erase}
                  onErased={death.onErased}
                />
                <div className="verdict__left">
                  <Lead sentences={leadOf(run)} />
                  <Figures entries={buildFigures(run)} />
                </div>
              </div>
              <ChecksBlock model={run} />
              <PromisesBlock model={run} />
              <ClaimsBlock model={run} />
            </>
          )}
          <StraysBlock model={run} />
          {run.verdict === undefined ? null : (
            <VerdictFoot verdict={run.verdict} origin={origin} historyLength={run.history.length} />
          )}
        </>
      )}
    </ScreenFrame>
  );
}
