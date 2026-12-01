import type { StoryEntry } from "../../loader/story.js";
import { CriterionText } from "../../text/InlineCode.js";
import { promiseLineParts } from "../landing-diff.js";
import type { Star } from "../landing-select-star.js";
import { fillHoles } from "../landing-story.js";
import { promiseLabel } from "../landing-text.js";

export type PromiseBlockProps = {
  star: Star;
  criterionText: string | undefined;
  /** The original source line of the Star's location. */
  sourceLine: string;
  /** The Promise count P, for the holes of the story sentences. */
  promises: number;
  entry?: StoryEntry | undefined;
};

/** The promise of the Star and the source line with the removed characters struck (3.5, 3.6, 3.14). */
export function PromiseBlock({
  star,
  criterionText,
  sourceLine,
  promises,
  entry,
}: PromiseBlockProps) {
  const parts = promiseLineParts(sourceLine, star.original, star.replacement);
  const holes = { promises, ...(star.witness === undefined ? {} : { witness: star.witness }) };
  const plainWords = entry === undefined ? undefined : fillHoles(entry.plainWords, holes);
  const removed = entry === undefined ? undefined : fillHoles(entry.removed, holes);
  return (
    <section className="replay__promise" aria-label="The promise">
      <p className="replay__promise-label">{promiseLabel(star)}</p>
      <p className="replay__criterion-text">
        <span className="replay__criterion-id">{star.criterionId}</span>
        {criterionText === undefined ? null : (
          <>
            {" "}
            <CriterionText text={criterionText} />
          </>
        )}
      </p>
      {plainWords === undefined ? null : <p className="replay__story">{plainWords}</p>}
      <div className="replay__codebox">
        <p className="replay__source">
          {star.file} · line {star.line}
        </p>
        <pre className="replay__code">
          <code>
            {parts.map((part, i) => {
              const key = `${i}-${part.kind}`;
              if (part.kind === "removed") {
                return (
                  <del key={key} className="replay__removed">
                    {part.text}
                  </del>
                );
              }
              if (part.kind === "added") {
                return (
                  <ins key={key} className="replay__added">
                    {part.text}
                  </ins>
                );
              }
              return <span key={key}>{part.text}</span>;
            })}
          </code>
        </pre>
      </div>
      {removed === undefined ? null : <p className="replay__story">{removed}</p>}
    </section>
  );
}
