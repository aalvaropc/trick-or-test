import { useState } from "react";
import type { RunModel } from "../../loader/run-model.js";
import type { StoryEntry } from "../../loader/story.js";
import type { Numbers, Star } from "../landing-select-star.js";
import {
  footer,
  type Step,
  stepHeading,
  stepHeadingParts,
  stepLine,
  underCreature,
} from "../landing-text.js";
import { SealDrawing } from "../verdict/SealGrid.js";
import { CreaturePlate } from "./CreaturePlate.js";
import { MarksPanel } from "./MarksPanel.js";
import { PromiseBlock } from "./PromiseBlock.js";

export type ReplayProps = {
  before: RunModel;
  after: RunModel;
  star: Star;
  numbers: Numbers;
  entry?: StoryEntry | undefined;
};

const TOGGLES: readonly { step: Step; label: string }[] = [
  { step: "broken", label: "1 · Broken" },
  { step: "unnoticed", label: "2 · Unnoticed" },
  { step: "caught", label: "3 · Caught" },
];

const NEXT: Record<Step, Step> = { broken: "unnoticed", unnoticed: "caught", caught: "broken" };

const mainLabel = (step: Step, n: Numbers): string => {
  if (step === "broken") return `Run the ${n.baseline} tests`;
  if (step === "unnoticed") return "Add the missing test";
  return "Replay from step 1";
};

/** The line of the Star's location in the `before` source, or "" when it is not there. */
const sourceLineOf = (before: RunModel, star: Star): string =>
  (before.report.files[star.file]?.source ?? "").split(/\r?\n/)[star.line - 1] ?? "";

/** The three-Step Replay (Requirements 2 and 3). No key handler: the buttons are native. */
export function Replay({ before, after, star, numbers, entry }: ReplayProps) {
  const [step, setStep] = useState<Step>("unnoticed");
  const [announcement, setAnnouncement] = useState("");

  const show = (next: Step) => {
    if (next === step) return;
    setStep(next);
    setAnnouncement(stepHeading(next, numbers, entry));
  };

  const mutant = before.mutants.find((m) => m.id === star.id);
  const species = mutant?.species ?? "Oathbreaker";
  const coverage = before.verdict?.coverage ?? [];
  const criterionText = coverage.find((c) => c.criterion === star.criterionId)?.text;
  const under = underCreature(step, star.criterionId, numbers);
  const heading = stepHeadingParts(step, numbers, entry);

  return (
    <section className="replay" aria-label="Replay" data-step={step}>
      <div className="replay__controls">
        <div className="replay__toggles">
          {TOGGLES.map((t) => (
            <button
              type="button"
              key={t.step}
              className="button button--secondary replay__toggle"
              aria-pressed={step === t.step}
              onClick={() => show(t.step)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`button ${step === "caught" ? "button--secondary" : "button--primary"} replay__main`}
          onClick={() => show(NEXT[step])}
        >
          {mainLabel(step, numbers)}
        </button>
      </div>
      <div className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </div>
      <div className="replay__stage">
        <div className="replay__creature">
          <CreaturePlate
            step={step}
            species={species}
            seed={star.id}
            mutant={mutant ?? {}}
            criterionId={star.criterionId}
          />
          <div className="replay__under">
            {step === "broken" ? null : (
              <span className="replay__under-seal">
                <SealDrawing kind={step === "caught" ? "closed" : "cracked"} />
              </span>
            )}
            <p className="replay__under-label">{under.label}</p>
            <p className="replay__under-sub">{under.sub}</p>
          </div>
        </div>
        <div className="replay__left">
          <div className="replay__text">
            <h2 className="replay__heading">
              {heading.plain}
              {heading.emphasis === undefined ? null : (
                <span className="replay__heading-emphasis">{heading.emphasis}</span>
              )}
            </h2>
            <p className="replay__line">{stepLine(step, numbers)}</p>
          </div>
          <PromiseBlock
            star={star}
            criterionText={criterionText}
            sourceLine={sourceLineOf(before, star)}
            promises={coverage.length}
            entry={entry}
          />
          <MarksPanel
            step={step}
            star={star}
            numbers={numbers}
            beforeTests={before.verdict?.baselineTests ?? []}
            afterTests={after.verdict?.baselineTests ?? []}
            entry={entry}
          />
        </div>
      </div>
      <footer className="replay__footer">
        <p>{footer(before)}</p>
        <p>
          Open the full report: <a href="#/demo/before">before the hunt</a>{" "}
          <a href="#/demo/after">after the hunt</a>
        </p>
      </footer>
    </section>
  );
}
