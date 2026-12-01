export type DiffPart = { kind: "kept" | "removed" | "added"; text: string };

// Prefix/suffix trim, not a general diff. The first occurrence of `original`
// in `line` is the one replaced.
export function diffReplacement(line: string, original: string, replacement: string): DiffPart[] {
  const at = line.indexOf(original);
  if (at < 0) return line === "" ? [] : [{ kind: "kept", text: line }];

  const max = Math.min(original.length, replacement.length);
  let prefix = 0;
  while (prefix < max && original[prefix] === replacement[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < max - prefix &&
    original[original.length - 1 - suffix] === replacement[replacement.length - 1 - suffix]
  ) {
    suffix++;
  }

  const raw: DiffPart[] = [
    { kind: "kept", text: line.slice(0, at) + original.slice(0, prefix) },
    { kind: "removed", text: original.slice(prefix, original.length - suffix) },
    { kind: "added", text: replacement.slice(prefix, replacement.length - suffix) },
    {
      kind: "kept",
      text: original.slice(original.length - suffix) + line.slice(at + original.length),
    },
  ];
  const parts: DiffPart[] = [];
  for (const part of raw) {
    if (part.text === "") continue;
    const last = parts[parts.length - 1];
    if (last !== undefined && last.kind === part.kind) last.text += part.text;
    else parts.push({ ...part });
  }
  return parts;
}

function mergeParts(parts: DiffPart[]): DiffPart[] {
  const merged: DiffPart[] = [];
  for (const part of parts) {
    if (part.text === "") continue;
    const last = merged[merged.length - 1];
    if (last !== undefined && last.kind === part.kind) last.text += part.text;
    else merged.push({ ...part });
  }
  return merged;
}

// Longest run shared by `original` and `replacement`. Ties go to the run that
// starts first in `original`, then first in `replacement`.
function longestSharedRun(
  original: string,
  replacement: string,
): { i: number; j: number; length: number } {
  let best = { i: 0, j: 0, length: 0 };
  for (let i = 0; i < original.length; i++) {
    for (let j = 0; j < replacement.length; j++) {
      let length = 0;
      while (
        i + length < original.length &&
        j + length < replacement.length &&
        original[i + length] === replacement[j + length]
      ) {
        length++;
      }
      if (length > best.length) best = { i, j, length };
    }
  }
  return best;
}

// Keeps the longest run that `original` and `replacement` share and strikes or
// adds only what lies around it. The run grows into the surrounding line while
// both versions of the line agree, so no character is struck and re-added.
export function promiseLineParts(line: string, original: string, replacement: string): DiffPart[] {
  const at = line.indexOf(original);
  const run = longestSharedRun(original, replacement);
  if (at < 0 || run.length === 0) return diffReplacement(line, original, replacement);

  const replaced = line.slice(0, at) + replacement + line.slice(at + original.length);
  let start = at + run.i;
  let replacedStart = at + run.j;
  let end = start + run.length;
  let replacedEnd = replacedStart + run.length;
  while (start > 0 && replacedStart > 0 && line[start - 1] === replaced[replacedStart - 1]) {
    start--;
    replacedStart--;
  }
  while (
    end < line.length &&
    replacedEnd < replaced.length &&
    line[end] === replaced[replacedEnd]
  ) {
    end++;
    replacedEnd++;
  }

  const left = line.slice(0, start);
  const right = line.slice(end);
  return mergeParts([
    ...diffReplacement(left, left, replaced.slice(0, replacedStart)),
    { kind: "kept", text: line.slice(start, end) },
    ...diffReplacement(right, right, replaced.slice(replacedEnd)),
  ]);
}
