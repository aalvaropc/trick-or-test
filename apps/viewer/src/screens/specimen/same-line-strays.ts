import { mutantHash } from "../../bestiary/mutant-hash.js";
import type { Mutant } from "../../loader/run-model.js";
import { STATE_WORDS } from "../verdict/state-words.js";
import type { AutopsySubject } from "./autopsy-headline.js";
import { type ChangeLine, changedLine } from "./change-box.js";

export type SameLineStray = { line: ChangeLine; species: string; stateLabel: string; href: string };

/** 24.9: the sentence that states how many Same-line strays there are. */
export function buildStrayCountSentence(n: number): string {
  const count = n === 0 ? "no change" : n === 1 ? "1 change" : `${n} changes`;
  return `StrykerJS made ${count} on this line in this run.`;
}

type CountedState = "survivor" | "killed" | "in-the-dark";

function countedState(m: Mutant): CountedState | undefined {
  return m.state === "survivor" || m.state === "killed" || m.state === "in-the-dark"
    ? m.state
    : undefined;
}

function lineOf(m: Mutant, source: string | undefined): ChangeLine {
  const lineNumber = m.location.start.line;
  const replacement = m.replacement;
  if (replacement === undefined) return { lineNumber, sign: "", text: "" };
  const changed =
    source === undefined || source === ""
      ? undefined
      : changedLine(source, m.location, replacement, m.original);
  if (changed === undefined) {
    return {
      lineNumber,
      sign: "",
      text: replacement,
      parts: [{ kind: "kept", text: replacement }],
    };
  }
  return {
    lineNumber,
    sign: "",
    text: changed.added.map((p) => p.text).join(""),
    parts: changed.full,
  };
}

/**
 * 24.9 to 24.11. Empty for an other bug. `source` is the source of `file`, used to show the line
 * of each stray with its change applied.
 */
export function sameLineStrays(
  subject: AutopsySubject,
  file: string,
  startLine: number,
  endLine: number,
  mutants: readonly Mutant[],
  source?: string,
): SameLineStray[] {
  if (subject.kind !== "planted" || startLine !== endLine) return [];
  const rows: SameLineStray[] = [];
  for (const m of mutants) {
    const state = countedState(m);
    if (state === undefined || m.requirement !== undefined || m.file !== file) continue;
    if (m.location.start.line !== startLine || m.location.end.line !== startLine) continue;
    rows.push({
      line: lineOf(m, source),
      species: m.species,
      stateLabel: STATE_WORDS[state],
      href: mutantHash(m.id),
    });
  }
  return rows;
}
