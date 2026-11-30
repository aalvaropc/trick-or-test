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
