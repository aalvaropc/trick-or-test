import type { Verdict } from "trick-or-test/report";
import { footLines, runFileLinks } from "./foot.js";

/** The foot of the Verdict (Requirement 16.26, 21.5, 21.6). The file links need a Run_Origin. */
export function VerdictFoot({
  verdict,
  origin,
  historyLength,
}: {
  verdict: Verdict | undefined;
  origin?: "before" | "after" | undefined;
  historyLength: number;
}) {
  const { sentence, tools } = footLines(verdict);
  const links =
    origin === undefined
      ? []
      : runFileLinks(origin, verdict !== undefined, historyLength, import.meta.env.BASE_URL);
  if (sentence === undefined && tools === undefined && links.length === 0) return null;
  return (
    <footer className="verdict__foot">
      {sentence === undefined ? null : <p className="verdict__foot-note">{sentence}</p>}
      {tools === undefined ? null : <p className="verdict__foot-tools">{tools}</p>}
      {links.length === 0 ? null : (
        <>
          <p className="verdict__foot-files">The files of this run:</p>
          <ul className="verdict__foot-links">
            {links.map((link) => (
              <li key={link.label}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </>
      )}
    </footer>
  );
}
