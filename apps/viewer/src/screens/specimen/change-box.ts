import type { ReportLocation } from "trick-or-test/report";
import { type DiffPart, promiseLineParts } from "../landing-diff.js";

export type ChangeLine = {
  lineNumber: number;
  sign: "-" | "+" | "";
  text: string;
  /** The parts of a one-line change, so a removed character can be struck through. */
  parts?: DiffPart[];
  suffix?: "the original" | "with the bug";
};

export type ChangeBox =
  | { kind: "rows"; file: string; startLine: number; lines: ChangeLine[] }
  | { kind: "no-source"; file: string; startLine: number; replacement: string | undefined }
  | { kind: "no-replacement"; file: string; startLine: number; lines: ChangeLine[] };

/** Context: up to 6 lines before, up to 1 after (24.4, 24.11). */
export const CONTEXT_BEFORE = 6;
export const CONTEXT_AFTER = 1;

const join = (parts: readonly DiffPart[]): string => parts.map((p) => p.text).join("");

const splitLines = (source: string): string[] => source.split(/\r?\n/);

const merge = (parts: DiffPart[]): DiffPart[] => {
  const merged: DiffPart[] = [];
  for (const part of parts) {
    if (part.text === "") continue;
    const last = merged[merged.length - 1];
    if (last !== undefined && last.kind === part.kind) last.text += part.text;
    else merged.push({ ...part });
  }
  return merged;
};

/**
 * The two versions of the one line a change touches: `removed` holds the kept and removed parts
 * (the line of the source), `added` the kept and added parts (the line with the change applied).
 * `full` holds every part. Undefined when the change is not on one line of the source.
 */
export type ChangedLine = { full: DiffPart[]; removed: DiffPart[]; added: DiffPart[] };

export function changedLine(
  source: string,
  location: ReportLocation,
  replacement: string,
  original?: string,
): ChangedLine | undefined {
  const { start, end } = location;
  if (start.line !== end.line || replacement.includes("\n")) return undefined;
  const line = splitLines(source)[start.line - 1];
  if (line === undefined) return undefined;
  const from = start.column - 1;
  const was = original ?? line.slice(from, end.column - 1);
  let full: DiffPart[];
  if (line.indexOf(was) === from) {
    full = promiseLineParts(line, was, replacement);
  } else {
    // The same text occurs earlier in the line: diff the tail so the change lands where the report says.
    const tail = promiseLineParts(line.slice(from), was, replacement);
    full = merge([{ kind: "kept", text: line.slice(0, from) }, ...tail]);
  }
  return {
    full,
    removed: full.filter((p) => p.kind !== "added"),
    added: full.filter((p) => p.kind !== "removed"),
  };
}

function rowsOf(lines: readonly string[], first: number, last: number): ChangeLine[] {
  const rows: ChangeLine[] = [];
  for (let i = Math.max(0, first); i <= Math.min(lines.length - 1, last); i++) {
    rows.push({ lineNumber: i + 1, sign: "", text: lines[i] ?? "" });
  }
  return rows;
}

export function buildChangeBox(
  file: string,
  location: ReportLocation,
  original: string | undefined,
  mutated: string | undefined,
  replacement: string | undefined,
  source: string | undefined,
): ChangeBox {
  const { start, end } = location;
  const startLine = start.line;
  if (source === undefined || source === "") {
    return { kind: "no-source", file, startLine, replacement };
  }
  const lines = splitLines(source);
  if (lines[start.line - 1] === undefined || lines[end.line - 1] === undefined) {
    return { kind: "no-source", file, startLine, replacement };
  }
  const before = rowsOf(lines, start.line - 1 - CONTEXT_BEFORE, start.line - 2);
  const after = rowsOf(lines, end.line, end.line - 1 + CONTEXT_AFTER);
  const oneLine =
    replacement === undefined ? undefined : changedLine(source, location, replacement, original);

  const removed: ChangeLine[] = [];
  for (let n = start.line; n <= end.line; n++) {
    removed.push({ lineNumber: n, sign: "-", text: lines[n - 1] ?? "" });
  }
  const lastRemoved = removed[removed.length - 1];
  if (lastRemoved !== undefined) lastRemoved.suffix = "the original";

  if (replacement === undefined || mutated === undefined) {
    // Without a replacement nothing is struck: the removed lines are shown as they are.
    return { kind: "no-replacement", file, startLine, lines: [...before, ...removed, ...after] };
  }

  let added: ChangeLine[];
  if (oneLine !== undefined) {
    const [only] = removed;
    if (only !== undefined) {
      only.parts = oneLine.removed;
      only.text = join(oneLine.removed);
    }
    added = [
      { lineNumber: start.line, sign: "+", text: join(oneLine.added), parts: oneLine.added },
    ];
  } else {
    const first = lines[start.line - 1] ?? "";
    const last = lines[end.line - 1] ?? "";
    const text = first.slice(0, start.column - 1) + replacement + last.slice(end.column - 1);
    added = text.split(/\r?\n/).map((t, i) => ({ lineNumber: start.line + i, sign: "+", text: t }));
  }
  const lastAdded = added[added.length - 1];
  if (lastAdded !== undefined) lastAdded.suffix = "with the bug";
  return { kind: "rows", file, startLine, lines: [...before, ...removed, ...added, ...after] };
}
