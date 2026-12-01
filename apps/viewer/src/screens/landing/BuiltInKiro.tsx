import type { StoryEntry } from "../../loader/story.js";
import { buildRepoLink, fillHoles } from "../landing-story.js";

export type BuiltInKiroProps = {
  entry?: StoryEntry | undefined;
  /** The Promise count P, for the holes of the descriptions. */
  promises: number;
};

type Usable = { href: string; text: string; description: string };

/** "Built inside Kiro." (Requirement 6, criterion 6.6; Requirement 7, criterion 7.6). */
export function BuiltInKiro({ entry, promises }: BuiltInKiroProps) {
  if (entry === undefined) return null;
  const { builtInKiro } = entry;
  const ref = { address: entry.repositoryAddress, branch: entry.repositoryBranch };
  const usable: Usable[] = [];
  for (const { link, description } of builtInKiro.entries) {
    const holes = "line" in link ? { promises, line: link.line } : { promises };
    const href = buildRepoLink(ref, link);
    const text = fillHoles(link.text, holes);
    const line = fillHoles(description, holes);
    if (href !== undefined && text !== undefined && line !== undefined) {
      usable.push({ href, text, description: line });
    }
  }
  if (usable.length === 0) return null;
  const opening = fillHoles(builtInKiro.opening, { promises });

  return (
    <section className="built" aria-labelledby="built-title">
      <h2 className="built__title" id="built-title">
        Built inside Kiro.
      </h2>
      {opening === undefined || opening === "" ? null : <p className="built__opening">{opening}</p>}
      <ul className="built__entries">
        {usable.map((item) => (
          <li className="built__entry" key={item.href}>
            <a href={item.href}>{item.text}</a>
            <p className="built__description">{item.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
