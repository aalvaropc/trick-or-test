import { Creature } from "../../bestiary/Creature.js";
import { mutantHash } from "../../bestiary/mutant-hash.js";
import type { RunModel } from "../../loader/run-model.js";
import { buildStrayRows, straysHeading, twinsSentence } from "./strays.js";

/** The block "strays" (Requirement 16.20 to 16.25). The squares are drawn by style rules only. */
export function StraysBlock({ model }: { model: RunModel }) {
  const rows = buildStrayRows(model);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  if (total === 0) return null;
  const caught = rows.reduce((sum, row) => sum + row.caught, 0);
  const twins = twinsSentence(model, total);
  return (
    <section className="strays">
      <h2 className="verdict__block-heading">{straysHeading(total, caught)}</h2>
      <p className="verdict__block-line">
        A stray is a change StrykerJS made from the code alone. It is not tied to a promise.
      </p>
      <p className="strays__note">
        One square per stray, grouped by species.
        {twins === undefined ? null : (
          <>
            {" "}
            <span className="strays__twins">{twins}</span>
          </>
        )}
      </p>
      <ul className="strays__rows">
        {rows.map((row) => (
          <li className="stray-row" key={row.species}>
            <div className="species-legend">
              <Creature
                species={row.species}
                seed={row.species}
                state="survivor"
                mutant={{}}
                place="speciesLegend"
              />
            </div>
            <div className="stray-row__name">
              <p className="stray-row__species">{row.species}</p>
              <p className="stray-row__kind">{row.kind}</p>
            </div>
            <div className="stray-row__marks">
              <div className="stray-row__squares" role="img" aria-label={row.label}>
                {Array.from({ length: row.squares.caught }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the squares are identical and ordered
                  <span className="stray-square" data-state="caught" key={`c${i}`} />
                ))}
                {Array.from({ length: row.squares.through }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the squares are identical and ordered
                  <span className="stray-square" data-state="through" key={`t${i}`} />
                ))}
              </div>
              {row.gotThrough >= 1 ||
              row.links.length > 0 ||
              row.moreLinks > 0 ||
              row.moreSquares > 0 ? (
                <div className="stray-row__under">
                  {row.gotThrough >= 1 ? (
                    <p className="stray-row__through-line">
                      <span className="stray-row__through">{row.gotThrough} got through</span>
                    </p>
                  ) : null}
                  {row.links.length > 0 || row.moreLinks > 0 || row.moreSquares > 0 ? (
                    <div className="stray-row__links">
                      {row.links.map((link) => (
                        <a href={mutantHash(link.id)} aria-label={link.name} key={link.id}>
                          {link.text}
                        </a>
                      ))}
                      {row.moreLinks > 0 ? (
                        <a href="#/plain">
                          {row.moreLinks} more that got through, in the plain view
                        </a>
                      ) : null}
                      {row.moreSquares > 0 ? (
                        <a href="#/plain">{row.moreSquares} more strays in the plain view</a>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            <p className="stray-row__count">
              {row.caught} of {row.total} caught
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
