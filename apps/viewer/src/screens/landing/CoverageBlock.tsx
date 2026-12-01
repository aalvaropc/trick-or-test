import type { CriterionCoverage } from "trick-or-test/report";
import type { RunModel } from "../../loader/run-model.js";
import { claimFact, lineFactView, scoreFact, scoreView, sealRows } from "../landing-coverage.js";
import { newTestsPhrase } from "../landing-marks.js";
import type { Numbers, Star } from "../landing-select-star.js";
import { coverageCaption, coverageHeading, coverageLine } from "../landing-text.js";
import { SealDrawing } from "../verdict/SealGrid.js";

export type CoverageBlockProps = {
  before: RunModel;
  after: RunModel;
  star: Star;
  numbers: Numbers;
  /** The Promise count P. */
  promises: number;
  /** The sentence "Neither removes the guard." of the Story_Entry, when there is one. */
  neitherRemovesGuard?: string | undefined;
};

type SealKind = "closed" | "cracked" | "empty" | "skipped" | "unrecognised";

const KIND: Record<string, SealKind> = {
  guarded: "closed",
  unguarded: "cracked",
  unattacked: "empty",
  skipped: "skipped",
};

const LABEL: Record<SealKind, string> = {
  closed: "guarded",
  cracked: "unguarded",
  empty: "no mutant bred",
  skipped: "skipped",
  unrecognised: "unrecognised status",
};

function SealRow({ label, coverage }: { label: string; coverage: readonly CriterionCoverage[] }) {
  return (
    <div className="coverage__row">
      <h3 className="coverage__row-label">{label}</h3>
      <div className="coverage__groups">
        {sealRows(coverage).map((group) => (
          <div className="coverage__group" key={group.requirement}>
            <ul className="coverage__seals">
              {group.seals.map((seal, i) => {
                const kind = KIND[seal.status] ?? "unrecognised";
                return (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: coverage ids may repeat; position is stable
                    key={`${seal.criterion}-${i}`}
                    className="coverage__seal"
                    data-criterion={seal.criterion}
                    data-seal={kind}
                  >
                    <SealDrawing kind={kind} />
                    <span className="coverage__criterion">{seal.criterion}</span>
                    <span className="visually-hidden">{LABEL[kind]}</span>
                  </li>
                );
              })}
            </ul>
            <p className="coverage__requirement">{group.requirement}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

type Fact = { key: string; heading: string; line?: string; code?: string[] };

/** The coverage heading, the two rows of seals and the three facts (Requirement 6, criterion 7.6). */
export function CoverageBlock({
  before,
  after,
  star,
  numbers,
  promises,
  neitherRemovesGuard,
}: CoverageBlockProps) {
  const beforeVerdict = before.verdict;
  const afterVerdict = after.verdict;
  const view =
    beforeVerdict?.strykerCounts === undefined || afterVerdict?.strykerCounts === undefined
      ? undefined
      : scoreView(beforeVerdict.strykerCounts, afterVerdict.strykerCounts);

  const phrase = newTestsPhrase(
    beforeVerdict?.baselineTests ?? [],
    afterVerdict?.baselineTests ?? [],
  );

  const facts: Fact[] = [];
  if (view !== undefined) {
    const score = scoreFact(view);
    facts.push({
      key: "score",
      heading: score.heading,
      ...(score.line === undefined ? {} : { line: score.line }),
    });
  }
  const lines = lineFactView(before.report, star, neitherRemovesGuard);
  if (lines !== undefined) {
    facts.push({
      key: "line",
      heading: lines.heading,
      line: lines.sentences.join(" "),
      code: lines.replacements,
    });
  }
  const claims = claimFact(beforeVerdict?.claimCounts);
  if (claims !== undefined) {
    facts.push({ key: "claims", heading: claims.heading, line: claims.lines.join(" ") });
  }

  return (
    <section className="coverage" aria-label="Coverage">
      {view === undefined ? null : (
        <>
          <h2 className="coverage__heading">{coverageHeading(view, numbers)}</h2>
          <p className="coverage__line">{coverageLine(view, numbers, phrase)}</p>
        </>
      )}
      <div className="coverage__panel">
        <SealRow label="Before" coverage={beforeVerdict?.coverage ?? []} />
        <SealRow label="After" coverage={afterVerdict?.coverage ?? []} />
        <p className="coverage__caption">{coverageCaption(promises)}</p>
      </div>
      {facts.length === 0 ? null : (
        <ul className="coverage__facts">
          {facts.map((fact) => (
            <li className="coverage__fact" key={fact.key}>
              <h3 className="coverage__fact-heading">{fact.heading}</h3>
              {fact.line === undefined ? null : <p className="coverage__fact-line">{fact.line}</p>}
              {fact.code === undefined || fact.code.length === 0 ? null : (
                <pre className="coverage__code">
                  {fact.code.map((text, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: replacements may repeat
                    <code key={i}>{text}</code>
                  ))}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
