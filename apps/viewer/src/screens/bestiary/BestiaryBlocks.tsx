import { CriterionText } from "../../text/InlineCode.js";
import { Chip, Drawing, GlyphRule, Plate, StateLabel } from "./BestiaryParts.js";
import {
  FACT,
  FILES_TEXT,
  GRID_CORNER,
  GRID_LABEL,
  GRID_LINE,
  HEADINGS,
  SPECIES_LINE,
  STATE_ORDER,
} from "./bestiary-text.js";
import type {
  BestiaryView,
  EntryView,
  GridRow,
  GroupView,
  ReadingView,
  StateCard,
} from "./bestiary-view.js";

const READING_ID = "bestiary-reading";
const SPECIES_ID = "bestiary-species";
const STATES_ID = "bestiary-states";
const GRID_ID = "bestiary-grid";

const slug = (species: string): string => `bestiary-${species.toLowerCase()}`;

/** Reading one creature (Requirement 58). */
export function ReadingBlock({ view }: { view: ReadingView }) {
  const { caption } = view;
  return (
    <section className="bestiary__block" aria-labelledby={READING_ID}>
      <h2 className="bestiary__heading" id={READING_ID}>
        {HEADINGS.reading}
      </h2>
      <p className="bestiary__line">{view.line}</p>
      <div className="bestiary__reading">
        <figure className="bestiary__figure">
          <Plate large>
            <div className="bestiary__art">
              <Drawing drawing={view.plate} place="specimenPlate" />
              {/* Leader lines in the units of the creature's viewBox, from each number to its place (58.1). */}
              <svg
                className="bestiary__leaders"
                viewBox="0 0 200 200"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M27 172 L52 164"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                <path
                  d="M176 64 L130 69"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                <path
                  d="M24 72 L79 108"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
              </svg>
              <span className="bestiary__mark bestiary__mark--body" aria-hidden="true">
                1
              </span>
              <span className="bestiary__mark bestiary__mark--eye" aria-hidden="true">
                2
              </span>
              <span className="bestiary__mark bestiary__mark--glyph" aria-hidden="true">
                3
              </span>
            </div>
          </Plate>
          <figcaption className="bestiary__caption">
            <span className="bestiary__caption-line">
              {caption.species} ·{" "}
              <span className="bestiary__caption-state" data-state={caption.mark.state}>
                {caption.mark.word}
              </span>
            </span>
            {caption.where === undefined ? null : (
              <span className="bestiary__caption-where">{caption.where}</span>
            )}
          </figcaption>
        </figure>
        <ol className="bestiary__key">
          {view.key.map((item) => (
            <li className="bestiary__key-item" key={item.n}>
              <span className="bestiary__key-number" aria-hidden="true">
                {item.n}
              </span>
              <div className="bestiary__key-body">
                <p className="bestiary__key-title">{item.title}</p>
                {item.chip === undefined ? null : (
                  <p className="bestiary__key-text">
                    <Chip>{item.chip}</Chip> {item.chipText}
                  </p>
                )}
                {item.promise === undefined ? null : (
                  <p className="bestiary__promise">
                    <CriterionText text={item.promise} />
                  </p>
                )}
                <p className="bestiary__key-text">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="bestiary__fact">
      <dt>{term}</dt>
      {children}
    </div>
  );
}

function SpeciesEntry({ entry }: { entry: EntryView }) {
  const { breaks, example, counts, files } = entry;
  return (
    <article
      className="bestiary__entry"
      data-species={entry.species}
      aria-labelledby={slug(entry.species)}
    >
      <Plate>
        <Drawing drawing={entry.plate} place="specimenPlate" />
      </Plate>
      <div className="bestiary__entry-text">
        <div className="bestiary__entry-head">
          <h3 className="bestiary__name" id={slug(entry.species)}>
            {entry.species}
          </h3>
          <span className="bestiary__tag">{entry.tag}</span>
        </div>
        {entry.lead === undefined ? null : <p className="bestiary__lead">{entry.lead}</p>}
        <p className="bestiary__kind">{entry.kind}</p>
        <dl className="bestiary__facts">
          {breaks === undefined ? null : (
            <Fact term={FACT.breaks}>
              <dd>
                <p className="bestiary__breaks-id">
                  <Chip>{breaks.id}</Chip> {breaks.requirement}
                </p>
                {breaks.text === undefined ? null : (
                  <p className="bestiary__promise bestiary__promise--small">
                    <CriterionText text={breaks.text} />
                  </p>
                )}
                {breaks.description === undefined ? null : (
                  <p className="bestiary__description">{breaks.description}</p>
                )}
              </dd>
            </Fact>
          )}
          <Fact term={FACT.body}>
            <dd className="bestiary__fact-text">{entry.body}</dd>
          </Fact>
          <Fact term={FACT.glyph}>
            <dd className="bestiary__fact-text">
              {entry.glyph === undefined ? null : (
                <>
                  <Chip>{entry.glyph}</Chip>{" "}
                </>
              )}
              <GlyphRule parts={entry.glyphRule} />
            </dd>
          </Fact>
          {example === undefined ? null : (
            <Fact term={FACT.example}>
              <dd className="bestiary__example">
                <span className="bestiary__change">
                  {example.original === undefined ? null : <code>{example.original}</code>}{" "}
                  <span className="bestiary__arrow">{FACT.to}</span>{" "}
                  {example.replacement === undefined ? null : <code>{example.replacement}</code>}
                </span>
                <span className="bestiary__where">
                  <a className="bestiary__loc" href={example.href}>
                    {example.where}
                  </a>
                  <span aria-hidden="true">·</span>
                  <StateLabel state={example.mark.state} />
                </span>
              </dd>
            </Fact>
          )}
          {counts === undefined ? null : (
            <Fact term={FACT.inThisRun}>
              <dd className="bestiary__count">
                <span>{counts.totalText}</span> · <span>{counts.caughtText}</span> ·{" "}
                <span
                  className="bestiary__through"
                  data-through={counts.through > 0 ? "some" : "none"}
                >
                  {counts.throughText}
                </span>
              </dd>
            </Fact>
          )}
          <Fact term={FACT.inTheFiles}>
            <dd className="bestiary__fact-text">
              {files.text}
              {files.code === undefined ? null : (
                <code className="bestiary__mutators">{files.code}</code>
              )}
              {files.runCode === undefined ? null : (
                <>
                  {" "}
                  {FILES_TEXT.inThisRun} <code className="bestiary__mutators">{files.runCode}</code>
                </>
              )}
            </dd>
          </Fact>
        </dl>
      </div>
    </article>
  );
}

/** The group of the planted bugs is a panel (61.6). */
const isPlantedGroup = (group: GroupView): boolean =>
  group.entries.some((entry) => entry.species === "Oathbreaker");

function SpeciesGroup({ group }: { group: GroupView }) {
  const planted = isPlantedGroup(group);
  return (
    <div className={planted ? "bestiary__group bestiary__group--planted" : "bestiary__group"}>
      <p className="bestiary__eyebrow">{group.eyebrow}</p>
      <p className="bestiary__group-line">{group.line}</p>
      {group.entries.map((entry) => (
        <SpeciesEntry entry={entry} key={entry.species} />
      ))}
    </div>
  );
}

/** Seven species: the kind of change (Requirement 59). */
export function SpeciesBlock({ groups }: { groups: GroupView[] }) {
  return (
    <section className="bestiary__block" aria-labelledby={SPECIES_ID}>
      <h2 className="bestiary__heading" id={SPECIES_ID}>
        {HEADINGS.species}
      </h2>
      <p className="bestiary__line">{SPECIES_LINE}</p>
      {groups.map((group) => (
        <SpeciesGroup group={group} key={group.eyebrow} />
      ))}
    </section>
  );
}

function Card({ card }: { card: StateCard }) {
  return (
    <figure className="bestiary__card" data-state={card.mark.state}>
      <Plate>
        <Drawing drawing={card.plate} place="specimenPlate" />
      </Plate>
      <figcaption className="bestiary__card-caption">
        <p className="bestiary__card-label">
          <StateLabel state={card.mark.state} />
        </p>
        <p className="bestiary__means">{card.means}</p>
        <dl className="bestiary__facts bestiary__facts--tight">
          <Fact term={FACT.drawnAs}>
            <dd className="bestiary__fact-text">{card.drawnAs}</dd>
          </Fact>
          <Fact term={FACT.onTheVerdict}>
            <dd className="bestiary__fact-data">{card.onTheVerdict}</dd>
          </Fact>
          {card.inThisRun === undefined ? null : (
            <Fact term={FACT.inThisRun}>
              <dd
                className={
                  card.inThisRun.count === 0 ? "bestiary__fact-text" : "bestiary__fact-data"
                }
              >
                {card.inThisRun.text}
              </dd>
            </Fact>
          )}
        </dl>
      </figcaption>
    </figure>
  );
}

/** Four states: what the tests did (Requirement 60, criteria 1 to 5). */
export function StatesBlock({ states }: { states: BestiaryView["states"] }) {
  return (
    <section className="bestiary__block" aria-labelledby={STATES_ID}>
      <h2 className="bestiary__heading" id={STATES_ID}>
        {HEADINGS.states}
      </h2>
      <p className="bestiary__line">{states.line}</p>
      <div className="bestiary__states">
        {states.cards.map((card) => (
          <Card card={card} key={card.mark.state} />
        ))}
      </div>
    </section>
  );
}

/** All twenty-eight, at list size (Requirement 60, criteria 6 and 7). */
export function GridBlock({ rows }: { rows: GridRow[] }) {
  return (
    <section className="bestiary__block" aria-labelledby={GRID_ID}>
      <h2 className="bestiary__heading" id={GRID_ID}>
        {HEADINGS.grid}
      </h2>
      <p className="bestiary__line">{GRID_LINE}</p>
      <table className="bestiary__grid" aria-label={GRID_LABEL}>
        <thead className="bestiary__grid-group">
          <tr className="bestiary__grid-row bestiary__grid-row--head">
            <th className="bestiary__grid-corner" scope="col">
              <span className="visually-hidden">{GRID_CORNER}</span>
            </th>
            {STATE_ORDER.map((state) => (
              <th className="bestiary__grid-head" scope="col" key={state}>
                <StateLabel state={state} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bestiary__grid-group">
          {rows.map((row) => (
            <tr className="bestiary__grid-row" key={row.species}>
              <th className="bestiary__grid-name" scope="row">
                {row.species}
              </th>
              {row.cells.map((cell) => (
                <td className="bestiary__grid-cell" key={cell.state}>
                  <Drawing drawing={cell} place="huntEntry" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
