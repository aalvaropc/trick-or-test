import type { BaselineTest, VerdictWitness } from "trick-or-test/report";
import type { LinkEntry, StoryEntry } from "../../loader/story.js";
import { claimingTests } from "../landing-claims.js";
import type { Star } from "../landing-select-star.js";
import { buildRepoLink, fillHoles, type HoleValues } from "../landing-story.js";
import { whyNobodyNoticed } from "../landing-text.js";
import { witnessCall, witnessView } from "../landing-witness.js";

export type WitnessBlockProps = {
  star: Star;
  /** The baseline tests of the `before` Verdict_File. */
  tests: readonly BaselineTest[];
  /** The Promise count P, for the holes of the story sentences. */
  promises: number;
  entry?: StoryEntry | undefined;
};

type Resolved = { href: string; text: string };

/** A Link_Entry with its text filled and its address built, or `undefined` so the item is omitted alone. */
function resolveLink(entry: StoryEntry, link: LinkEntry, holes: HoleValues): Resolved | undefined {
  const href = buildRepoLink(
    { address: entry.repositoryAddress, branch: entry.repositoryBranch },
    link,
  );
  if (href === undefined) return undefined;
  const text = fillHoles(link.text, "line" in link ? { ...holes, line: link.line } : holes);
  return text === undefined ? undefined : { href, text };
}

function Quoted({ text, emphasis }: { text: string; emphasis: string | undefined }) {
  const at = emphasis === undefined || emphasis === "" ? -1 : text.indexOf(emphasis);
  return (
    <pre className="witness__code">
      <code>
        {emphasis === undefined || at < 0 ? (
          text
        ) : (
          <>
            {text.slice(0, at)}
            <strong className="witness__emphasis">{emphasis}</strong>
            {text.slice(at + emphasis.length)}
          </>
        )}
      </code>
    </pre>
  );
}

function Answers({ witness }: { witness: VerdictWitness }) {
  const view = witnessView(witness);
  if (view.kind === "text") {
    return (
      <div className="witness__answers">
        <p className="witness__answer">
          <span className="witness__label">Spec says</span> <code>{view.spec}</code>
        </p>
        <p className="witness__answer">
          <span className="witness__label">Bug gives</span> <code>{view.bug}</code>
        </p>
      </div>
    );
  }
  return (
    <table className="witness__table">
      <thead>
        <tr>
          <th scope="col">Field</th>
          <th scope="col">Spec says</th>
          <th scope="col">Bug gives</th>
          <th scope="col" className="witness__differs">
            <span className="visually-hidden">Differs</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {view.rows.map((row) => (
          <tr key={row.field}>
            <th scope="row">
              <code>{row.field}</code>
            </th>
            <td>
              <code>{row.spec}</code>
            </td>
            <td data-differs={row.differs}>
              <code>{row.bug}</code>
            </td>
            <td className="witness__differs">{row.differs ? "≠" : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** "One input, two answers." and "Why nobody noticed" (Requirement 5, criterion 7.6). */
export function WitnessBlock({ star, tests, promises, entry }: WitnessBlockProps) {
  const witness = star.witness;
  const holes: HoleValues = { promises, ...(witness === undefined ? {} : { witness }) };
  const opening = entry === undefined ? undefined : fillHoles(entry.oneInputOpening, holes);
  const claiming = claimingTests(tests, star.criterionId);
  const sentences = whyNobodyNoticed(claiming);

  const noticed = entry?.noticed;
  const paragraph = noticed === undefined ? undefined : fillHoles(noticed.paragraph, holes);
  const followUp = noticed === undefined ? undefined : fillHoles(noticed.followUp, holes);
  const links: Resolved[] = [];
  if (entry !== undefined && noticed !== undefined) {
    for (const link of [noticed.sourceLink, noticed.testLink, noticed.commitLink]) {
      const resolved = resolveLink(entry, link, holes);
      if (resolved !== undefined) links.push(resolved);
    }
  }

  return (
    <section className="witness" aria-label="One input, two answers">
      {witness === undefined ? null : <h2 className="witness__title">One input, two answers.</h2>}
      {witness === undefined || opening === undefined ? null : (
        <p className="witness__opening">{opening}</p>
      )}
      <div className="witness__columns">
        {witness === undefined ? null : (
          <div className="witness__input">
            <p className="witness__label">The input</p>
            <pre className="witness__code">
              <code>{witnessCall(witness, witness.export)}</code>
            </pre>
          </div>
        )}
        <div className="witness__right">
          {witness === undefined ? null : (
            <div className="witness__panel">
              <Answers witness={witness} />
              <p className="witness__note">
                The spec's answer was confirmed by running the original code.
              </p>
            </div>
          )}
          <div className="witness__why">
            <h3 className="witness__subtitle">Why nobody noticed</h3>
            {claiming.map((test, i) => (
              <p className="witness__claim" key={test.testId}>
                {sentences[i]}
              </p>
            ))}
            {paragraph === undefined ? null : <p className="witness__why-paragraph">{paragraph}</p>}
            {noticed === undefined ? null : (
              <Quoted text={noticed.sourceLink.lineText} emphasis={noticed.emphasis} />
            )}
            {followUp === undefined ? null : <p className="witness__why-paragraph">{followUp}</p>}
            {links.length === 0 ? null : (
              <ul className="witness__links">
                {links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.text}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
