import type { FigureEntry } from "./figures.js";

const NOTE_ENTRIES: ReadonlySet<FigureEntry["id"]> = new Set(["stryker", "tests"]);

/**
 * The Figures (14.9, 14.10): one `dl`, one `div` per entry. A value holds its number in its own
 * span and its caption in another. In the entries `stryker` and `tests` the values after the
 * first are one text, a note.
 */
export function Figures({ entries }: { entries: FigureEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <dl className="verdict__figures">
      {entries.map((entry) => (
        <div key={entry.id} className="verdict__figure" data-wide={entry.wide ? "true" : undefined}>
          <dt className="verdict__figure-label">{entry.label}</dt>
          {entry.values.map((value, index) =>
            index > 0 && NOTE_ENTRIES.has(entry.id) ? (
              <dd key={`${value.text}-${value.caption ?? ""}`} className="verdict__figure-note">
                {value.caption === undefined ? value.text : `${value.text} ${value.caption}`}
              </dd>
            ) : (
              <dd key={`${value.text}-${value.caption ?? ""}`} className="verdict__figure-value">
                <span
                  className="verdict__figure-number"
                  data-tone={value.tone}
                  data-testid={value.testId}
                >
                  {value.text}
                </span>
                {value.caption === undefined ? null : (
                  <>
                    {" "}
                    <span className="verdict__figure-caption">{value.caption}</span>
                  </>
                )}
              </dd>
            ),
          )}
        </div>
      ))}
    </dl>
  );
}
