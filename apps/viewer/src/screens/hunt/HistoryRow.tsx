import { Fragment, type ReactNode } from "react";
import type { CoverageLineView } from "./history-rows.js";
import type { HistoryRowView } from "./history-view.js";
import { SealStrip } from "./SealStrip.js";

function unguardedText(count: number, line: CoverageLineView): string {
  if (line.unguardedIds.length === 0) return `${count} unguarded`;
  const more = line.unguardedMore > 0 ? ` and ${line.unguardedMore} more` : "";
  return `${count} unguarded: ${line.unguardedIds.join(", ")}${more}`;
}

function CoverageLine({ line }: { line: CoverageLineView }) {
  return (
    <p className="hunt__coverage">
      {line.parts.map((part, index) => (
        <Fragment key={part.word}>
          {index === 0 ? "" : " · "}
          {part.emphasis ? (
            <span className="hunt__unguarded">{unguardedText(part.count, line)}</span>
          ) : (
            `${part.count} ${part.word}`
          )}
        </Fragment>
      ))}
    </p>
  );
}

/**
 * One row of the History (31.2 to 31.9): the Run column, then the Detail column. `renderKilled`
 * draws one id of the Newly caught list, so the row does not import the screen.
 */
export function HistoryRow({
  row,
  renderKilled,
}: {
  row: HistoryRowView;
  renderKilled: (id: string) => ReactNode;
}) {
  const list =
    row.killedIds.length === 0 ? null : (
      <ul className="hunt__killed" aria-label="Newly caught">
        {row.killedIds.map((id, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: ids may repeat; the list is never reordered
          <li key={`${index}-${id}`}>{renderKilled(id)}</li>
        ))}
      </ul>
    );
  const longList = row.isLong && list !== null && row.caughtSentence !== undefined;
  return (
    <li className="hunt__entry">
      <div className="hunt__run-column">
        <p>Run {row.runNumber}</p>
        <p>
          <time className="hunt__time" dateTime={row.time}>
            {row.time}
          </time>
        </p>
        <p>
          commit{" "}
          <code className="hunt__commit" title={row.commit}>
            {row.commitShort}
          </code>
        </p>
      </div>
      <div className="hunt__detail">
        <SealStrip groups={row.seals} />
        {row.coverage === undefined ? null : <CoverageLine line={row.coverage} />}
        {row.result === undefined ? null : (
          <p className="hunt__survivors">
            <strong>{row.result.caught}</strong> caught ·{" "}
            <span
              className="hunt__through"
              data-got-through={row.result.gotThrough === 0 ? "0" : "some"}
            >
              <span className="hunt__survivors-count">{row.result.gotThrough}</span> got through
            </span>{" "}
            · planted bugs and strays
          </p>
        )}
        {longList || row.caughtSentence === undefined ? null : (
          <p className="hunt__newly-caught">{row.caughtSentence}</p>
        )}
        {row.guardedSentence === undefined ? null : (
          <p className="hunt__newly-guarded">{row.guardedSentence}</p>
        )}
        {longList ? (
          <details>
            <summary>{row.caughtSentence}</summary>
            {list}
          </details>
        ) : (
          list
        )}
      </div>
    </li>
  );
}
