// Glob patterns of Layer 2 (agent-guard Requirement 4.2, design "Layer 2 command analysis",
// step 7). Only unquoted `*`, `?`, `[...]` and `{a,b}` are patterns. Imports no `node:` module.
import { isAbsolutePath } from "./posix-path.js";
import type { Word } from "./shell-words.js";

interface Pattern {
  readonly text: string;
  readonly unquoted: readonly boolean[];
}

/** At most this many patterns come out of brace expansion; the rest are dropped. */
const MAX_EXPANSIONS = 1024;

const slice = (p: Pattern, from: number, to: number): Pattern => ({
  text: p.text.slice(from, to),
  unquoted: p.unquoted.slice(from, to),
});

const concat = (...parts: readonly Pattern[]): Pattern => ({
  text: parts.map((p) => p.text).join(""),
  unquoted: parts.flatMap((p) => p.unquoted),
});

/** Index of the unquoted `]` that closes the class opened at `open`, or -1. */
const closingBracket = (p: Pattern, open: number): number => {
  let k = open + 1;
  if (p.text[k] === "!" || p.text[k] === "^") k += 1;
  if (p.text[k] === "]") k += 1;
  for (; k < p.text.length; k++) {
    if (p.text[k] === "/") return -1;
    if (p.text[k] === "]" && p.unquoted[k]) return k;
  }
  return -1;
};

/** The first `{a,b}` group: the bounds of its braces and its top-level commas. */
const braceGroup = (p: Pattern): number[] | undefined => {
  for (let start = 0; start < p.text.length; start++) {
    if (p.text[start] !== "{" || !p.unquoted[start]) continue;
    let depth = 0;
    const bounds = [start];
    for (let k = start; k < p.text.length; k++) {
      if (!p.unquoted[k]) continue;
      const c = p.text[k];
      if (c === "{") depth += 1;
      else if (c === "," && depth === 1) bounds.push(k);
      else if (c === "}") {
        depth -= 1;
        if (depth === 0) {
          if (bounds.length > 1) return [...bounds, k];
          break;
        }
      }
    }
  }
  return undefined;
};

const expandBraces = (p: Pattern, out: Pattern[]): void => {
  if (out.length >= MAX_EXPANSIONS) return;
  const bounds = braceGroup(p);
  if (bounds === undefined) {
    out.push(p);
    return;
  }
  const prefix = slice(p, 0, bounds[0] as number);
  const suffix = slice(p, (bounds[bounds.length - 1] as number) + 1, p.text.length);
  for (let a = 0; a + 1 < bounds.length; a++) {
    const alternative = slice(p, (bounds[a] as number) + 1, bounds[a + 1] as number);
    expandBraces(concat(prefix, alternative, suffix), out);
  }
};

/** True when the word holds an unquoted `*`, `?`, a closed `[...]` or a `{a,b}` group. */
export const hasGlob = (word: Word): boolean => {
  for (let k = 0; k < word.text.length; k++) {
    if (!word.unquoted[k]) continue;
    const c = word.text[k];
    if (c === "*" || c === "?") return true;
    if (c === "[" && closingBracket(word, k) !== -1) return true;
  }
  return braceGroup(word) !== undefined;
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

const segmentRegExp = (segment: Pattern): string => {
  const first = segment.text[0];
  const wild = segment.unquoted[0] === true && (first === "*" || first === "?" || first === "[");
  let out = wild ? "(?!\\.)" : "";
  for (let k = 0; k < segment.text.length; k++) {
    const c = segment.text[k] as string;
    if (segment.unquoted[k]) {
      if (c === "*") {
        out += "[^/]*";
        continue;
      }
      if (c === "?") {
        out += "[^/]";
        continue;
      }
      if (c === "[") {
        const close = closingBracket(segment, k);
        if (close !== -1) {
          const body = segment.text.slice(k + 1, close);
          const negated = body.startsWith("!") || body.startsWith("^");
          const members = (negated ? body.slice(1) : body).replace(/[\\\]^]/g, "\\$&");
          out += negated ? `[^/${members}]` : `[${members}]`;
          k = close;
          continue;
        }
      }
    }
    out += escapeRegExp(c);
  }
  return out;
};

const isLiteral = (segment: Pattern, text: string): boolean => segment.text === text;

const isDoubleStar = (segment: Pattern): boolean =>
  segment.text === "**" && segment.unquoted.every(Boolean);

/** A regular expression for one brace-free pattern, made absolute against `base`. */
const toRegExp = (pattern: Pattern, base: string): RegExp => {
  const prefix: Pattern = {
    text: `${base}/`,
    unquoted: new Array<boolean>(base.length + 1).fill(false),
  };
  const absolute = isAbsolutePath(pattern.text) ? pattern : concat(prefix, pattern);
  const segments: Pattern[] = [];
  let start = 0;
  for (let k = 0; k <= absolute.text.length; k++) {
    if (k < absolute.text.length && absolute.text[k] !== "/") continue;
    const segment = slice(absolute, start, k);
    start = k + 1;
    if (isLiteral(segment, "") || isLiteral(segment, ".")) continue;
    const previous = segments[segments.length - 1];
    const literalPrevious = previous !== undefined && !hasGlob({ ...previous, dynamic: false });
    if (isLiteral(segment, "..") && literalPrevious) {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  if (segments.length === 0) return /^\/$/;
  const body = segments
    .map((segment) => (isDoubleStar(segment) ? "(?:/[^/]+)*" : `/${segmentRegExp(segment)}`))
    .join("");
  return new RegExp(`^${body}$`);
};

/**
 * The paths of `paths` (absolute, normalised) that the word matches as a glob. A relative word is
 * taken under `base`. `*` and `?` stay within one path segment and do not match a leading dot;
 * `**` as a whole segment matches any number of folders.
 */
export const matchGlob = (word: Word, base: string, paths: readonly string[]): string[] => {
  const patterns: Pattern[] = [];
  expandBraces(word, patterns);
  const regExps = patterns.map((pattern) => toRegExp(pattern, base));
  return paths.filter((path) => regExps.some((regExp) => regExp.test(path)));
};
