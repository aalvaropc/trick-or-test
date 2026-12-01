import type { BaselineTest } from "trick-or-test/report";
import type { StoryEntry } from "../../loader/story.js";
import { groupBaselineTests, type Mark, type MarkGroup, newTestGroups } from "../landing-marks.js";
import type { Numbers, Star } from "../landing-select-star.js";
import { buildRepoLink } from "../landing-story.js";
import { legend, marksCaption, newTestsLabel, type Step, testsLabel } from "../landing-text.js";

export type MarksPanelProps = {
  step: Step;
  star: Star;
  numbers: Numbers;
  beforeTests: readonly BaselineTest[];
  afterTests: readonly BaselineTest[];
  entry?: StoryEntry | undefined;
};

function MarkShape({ mark, filled }: { mark: Mark & { crossed?: boolean }; filled: boolean }) {
  return (
    <svg
      className="replay__mark"
      role="img"
      aria-label={mark.testId}
      data-kind={mark.kind}
      data-filled={filled}
      data-ringed={mark.ringed}
      {...(mark.crossed === undefined ? {} : { "data-crossed": mark.crossed })}
      viewBox="0 0 20 20"
      width="20"
      height="20"
      focusable="false"
    >
      {mark.kind === "property" ? (
        <path className="replay__shape" d="M10 3 L17 10 L10 17 L3 10 Z" />
      ) : (
        <rect className="replay__shape" x="4" y="4" width="12" height="12" />
      )}
      {mark.ringed ? <circle className="replay__ring" cx="10" cy="10" r="9" /> : null}
      {mark.crossed === true ? (
        <path className="replay__cross" d="M6.5 6.5 L13.5 13.5 M13.5 6.5 L6.5 13.5" />
      ) : null}
    </svg>
  );
}

function Groups({ groups, filled }: { groups: readonly MarkGroup[]; filled: boolean }) {
  return (
    <>
      {groups.map((group) => (
        <div className="replay__group" key={group.label}>
          <p className="replay__group-label">{group.label}</p>
          <ul className="replay__marks">
            {group.marks.map((mark) => (
              <li key={mark.testId}>
                <MarkShape mark={mark} filled={filled} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** The test suite as marks: one per baseline test, then the New tests on Caught (3.7 to 3.9, 3.15). */
export function MarksPanel({
  step,
  star,
  numbers,
  beforeTests,
  afterTests,
  entry,
}: MarksPanelProps) {
  const filled = step !== "broken";
  const commitHref =
    entry === undefined
      ? undefined
      : buildRepoLink(
          { address: entry.repositoryAddress, branch: entry.repositoryBranch },
          entry.testsCommit,
        );
  const baseline = groupBaselineTests(beforeTests, star.criterionId);
  const added =
    step === "caught"
      ? newTestGroups(beforeTests, afterTests, star.criterionId, star.killingTests)
      : [];
  const caption = marksCaption(step, star.criterionId, numbers);
  return (
    <section className="replay__marks-panel" aria-label="The tests">
      <p className="replay__tests-label">
        {testsLabel(numbers)}
        {entry === undefined ? null : entry.testsSuffix}
        {entry === undefined || commitHref === undefined ? null : (
          <>
            {" · "}
            <a href={commitHref}>{entry.testsCommit.text}</a>
          </>
        )}
      </p>
      <Groups groups={baseline} filled={filled} />
      {caption === "" ? null : <p className="replay__caption">{caption}</p>}
      {step === "caught" ? (
        <>
          <p className="replay__new-label">{newTestsLabel(added, numbers)}</p>
          <Groups groups={added} filled />
        </>
      ) : null}
      <p className="replay__legend">{legend(step, star.criterionId)}</p>
    </section>
  );
}
