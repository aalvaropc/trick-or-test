import { useEffect, useState } from "react";
import { FontLicences } from "../app/FontLicences.js";
import { LoadErrorView } from "../app/LoadErrorView.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import { fetchDemoRun } from "../loader/fetch-demo-run.js";
import { buildRunModel, type RunModel } from "../loader/run-model.js";
import { committedStory, type Story } from "../loader/story.js";
import type { LoadError } from "../loader/types.js";
import { BuiltInKiro } from "./landing/BuiltInKiro.js";
import { CoverageBlock } from "./landing/CoverageBlock.js";
import { FALLBACK_TITLE, FallbackHeadline } from "./landing/FallbackHeadline.js";
import { LoadYourOwnRun } from "./landing/LoadYourOwnRun.js";
import { Replay } from "./landing/Replay.js";
import { WitnessBlock } from "./landing/WitnessBlock.js";
import { type Numbers, type Star, selectStar } from "./landing-select-star.js";
import { headline } from "./landing-text.js";

/** How long the page waits for the two Demo_Runs before it shows no Replay (2.10). */
export const DEMO_WAIT_MS = 5_000;

const EYEBROW = "An audit for the tests your AI agent wrote";
const LEDE =
  "Trick or Test plants one bug per promise in your Kiro spec, then shows which promises no test is watching.";

type Phase =
  | { state: "loading" }
  | { state: "unavailable"; error?: LoadError }
  | { state: "ready"; before: RunModel; after: RunModel; star: Star; numbers: Numbers };

/**
 * Landing screen (Requirements 1 to 3, 5 to 7): the Replay of one recorded bug, the blocks that
 * follow it, and the way to load a run. When the two Demo_Runs cannot give a Star, the page shows
 * the fallback headline with the two demo links and no Replay (2.10).
 */
export function Landing({
  story = committedStory,
  loadError,
  notice,
}: {
  story?: Story;
  loadError?: LoadError;
  notice?: string;
} = {}) {
  const [phase, setPhase] = useState<Phase>({ state: "loading" });

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      if (!current) return;
      setPhase((previous) => (previous.state === "loading" ? { state: "unavailable" } : previous));
    }, DEMO_WAIT_MS);
    void Promise.all([fetchDemoRun("before"), fetchDemoRun("after")]).then(([first, second]) => {
      if (!current) return;
      clearTimeout(timer);
      let next: Phase;
      if (!first.ok) next = { state: "unavailable", error: first.error };
      else if (!second.ok) next = { state: "unavailable", error: second.error };
      else {
        const before = buildRunModel(first.value);
        const after = buildRunModel(second.value);
        const picked = selectStar(before, after);
        next = picked.ok
          ? { state: "ready", before, after, star: picked.star, numbers: picked.numbers }
          : { state: "unavailable" };
      }
      setPhase((previous) => (previous.state === "loading" ? next : previous));
    });
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, []);

  const error = loadError ?? (phase.state === "unavailable" ? phase.error : undefined);
  const entry =
    phase.state === "ready" && Object.hasOwn(story, phase.star.id)
      ? story[phase.star.id]
      : undefined;

  let title: React.ReactNode = FALLBACK_TITLE;
  if (phase.state === "ready") {
    const [first, second] = headline(phase.numbers);
    title = (
      <>
        {first}
        <br />
        {second}
      </>
    );
  }

  const coverage = phase.state === "ready" ? (phase.before.verdict?.coverage ?? []) : [];
  const specName = phase.state === "ready" ? phase.before.verdict?.metadata.specName : undefined;

  return (
    <ScreenFrame
      screen="landing"
      title={title}
      eyebrow={<p className="landing__eyebrow">{EYEBROW}</p>}
      intro={<p className="landing__intro">{LEDE}</p>}
    >
      {notice === undefined ? null : <p role="status">{notice}</p>}
      {phase.state === "ready" ? (
        <>
          <Replay
            before={phase.before}
            after={phase.after}
            star={phase.star}
            numbers={phase.numbers}
            entry={entry}
          />
          <WitnessBlock
            star={phase.star}
            tests={phase.before.verdict?.baselineTests ?? []}
            promises={coverage.length}
            entry={entry}
          />
          <CoverageBlock
            before={phase.before}
            after={phase.after}
            star={phase.star}
            numbers={phase.numbers}
            promises={coverage.length}
            neitherRemovesGuard={entry?.neitherRemovesGuard}
          />
          <BuiltInKiro entry={entry} promises={coverage.length} />
        </>
      ) : (
        <FallbackHeadline />
      )}
      {error === undefined ? null : <LoadErrorView error={error} />}
      <LoadYourOwnRun />
      <div className="landing__end-row">
        {specName === undefined ? null : (
          <p className="landing__provenance">
            Every number on this page comes from two recorded runs of {specName}.
          </p>
        )}
        <FontLicences />
      </div>
    </ScreenFrame>
  );
}
