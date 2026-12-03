// Layer 2: the classification of a shell command (agent-guard Requirement 4, design "Layer 2
// command analysis", steps 1, 6, 7 and 8). Text only: nothing is run, and every fact about the
// file system arrives as plain data in the view (Requirement 4.6).
import { hasGlob, matchGlob } from "./glob.js";
import { LOCK_CONFIG_PATH, LOCK_FOLDER, LOCKED_FOLDER, MANIFEST_PATH } from "./lock-paths.js";
import { categorisePath, type PathView, reportPath } from "./path-category.js";
import { baseName, isAbsolutePath, isAtOrUnder, joinPath, normalizePath } from "./posix-path.js";
import { parseCommand, type Word } from "./shell-words.js";

export type CommandVerdict =
  | { readonly kind: "allow" }
  | { readonly kind: "deny"; readonly category: "locked" | "own"; readonly path: string }
  | { readonly kind: "deny-lock-folder"; readonly target: string }
  | { readonly kind: "deny-refresh" }
  | { readonly kind: "ask"; readonly target: string }
  | { readonly kind: "not-understood" };

/** The view of the shell, plus the facts that Layer 2 needs about the target paths. */
export interface CommandView extends PathView {
  /** Resolved absolute paths of the target words that exist as folders (Requirement 4.17). */
  readonly dirs: ReadonlySet<string>;
  /**
   * A path that `targetWords` gave to the path resolved through symbolic links, or `null` when
   * the shell could not resolve it. A path without an entry is used as it is.
   */
  readonly resolved: ReadonlyMap<string, string | null>;
}

/** A word that the classification judges, with the base it resolves against. */
export interface TargetWord {
  readonly word: string;
  readonly base: string;
  /** The word joined to the base and normalised, for the shell to resolve. */
  readonly path: string;
}

type Judgement =
  | { readonly kind: "word"; readonly word: Word; readonly base: string | undefined }
  | {
      readonly kind: "into";
      readonly folder: Word;
      readonly sources: readonly Word[];
      readonly base: string | undefined;
    }
  | { readonly kind: "ask"; readonly target: string }
  | { readonly kind: "lock-folder"; readonly target: string }
  | { readonly kind: "refresh" };

const ALLOW: CommandVerdict = { kind: "allow" };
const NONE: ReadonlySet<string> = new Set();

const isFlag = (w: Word): boolean => !w.dynamic && w.text.startsWith("-") && w.text !== "-";

const programName = (w: Word | undefined): string | undefined =>
  w === undefined || w.dynamic ? undefined : baseName(w.text);

const literalWord = (text: string): Word => ({
  text,
  unquoted: new Array<boolean>(text.length).fill(false),
  dynamic: false,
});

const sliceWord = (w: Word, from: number): Word => ({
  text: w.text.slice(from),
  unquoted: w.unquoted.slice(from),
  dynamic: w.dynamic,
});

/** The words after the options: `--` ends the options, and a valued option takes the next word. */
const operands = (args: readonly Word[], valued: ReadonlySet<string>): Word[] => {
  const out: Word[] = [];
  let options = true;
  for (let k = 0; k < args.length; k++) {
    const w = args[k] as Word;
    if (options && !w.dynamic && w.text === "--") {
      options = false;
    } else if (options && isFlag(w)) {
      if (valued.has(w.text)) k += 1;
    } else {
      out.push(w);
    }
  }
  return out;
};

const REFRESH_SCRIPT_RUNNERS: ReadonlySet<string> = new Set(["npm", "pnpm", "yarn", "bun"]);
const REFRESH_FILE_RUNNERS: ReadonlySet<string> = new Set(["node", "npx", "tsx", "bun", "deno"]);

/** True when a simple command runs the Refresh_Command (Requirement 4.4). */
const runsRefresh = (words: readonly Word[]): boolean => {
  const program = programName(words[0]);
  if (program === undefined) return false;
  const args = words.slice(1);
  if (REFRESH_SCRIPT_RUNNERS.has(program)) {
    if (args.some((w) => !w.dynamic && w.text === "lock:refresh")) return true;
  }
  if (REFRESH_FILE_RUNNERS.has(program)) {
    const first = args.find((w) => !w.text.startsWith("-"));
    if (first !== undefined && !first.dynamic) {
      return /^lock-refresh\.(?:js|mjs|cjs|ts)$/.test(baseName(first.text));
    }
  }
  return false;
};

const SED_VALUED: ReadonlySet<string> = new Set([
  "-e",
  "-f",
  "-l",
  "--expression",
  "--file",
  "--line-length",
]);
const COPY_VALUED: ReadonlySet<string> = new Set([
  "-S",
  "--suffix",
  "-m",
  "--mode",
  "-o",
  "--owner",
  "-g",
  "--group",
]);
const REMOVE_VALUED: ReadonlySet<string> = new Set(["-s", "--size", "-r", "--reference"]);
const XARGS_VALUED: ReadonlySet<string> = new Set([
  "-I",
  "-n",
  "-L",
  "-P",
  "-s",
  "-d",
  "-E",
  "-a",
  "--arg-file",
  "--delimiter",
  "--max-args",
  "--max-procs",
  "--replace",
  "--eof",
  "--max-lines",
  "--max-chars",
]);
const GIT_VALUED: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["checkout", new Set(["-b", "-B", "--orphan"])],
  ["restore", new Set(["-s", "--source"])],
  ["stash", new Set(["-m", "--message"])],
  ["rm", NONE],
  ["mv", NONE],
  ["reset", NONE],
  ["apply", NONE],
]);

const sedInPlace = (args: readonly Word[]): boolean => {
  for (let k = 0; k < args.length; k++) {
    const w = args[k] as Word;
    if (!isFlag(w)) continue;
    if (w.text === "--") return false;
    if (/^--in-place(?:=|$)/.test(w.text)) return true;
    if (!w.text.startsWith("--") && /^-[A-Za-z]*i/.test(w.text)) return true;
    if (SED_VALUED.has(w.text)) k += 1;
  }
  return false;
};

/** `cp`, `ln`, `install` and `mv`: the sources and the last argument or the `-t` folder. */
const copyTargets = (args: readonly Word[]): { sources: Word[]; folder: Word | undefined } => {
  let folder: Word | undefined;
  const rest: Word[] = [];
  for (let k = 0; k < args.length; k++) {
    const w = args[k] as Word;
    if (!w.dynamic && (w.text === "-t" || w.text === "--target-directory")) {
      folder = args[k + 1];
      k += 1;
    } else if (!w.dynamic && w.text.startsWith("--target-directory=")) {
      folder = sliceWord(w, "--target-directory=".length);
    } else if (!w.dynamic && /^-t./.test(w.text)) {
      folder = sliceWord(w, 2);
    } else {
      rest.push(w);
    }
  }
  const files = operands(rest, COPY_VALUED);
  if (folder !== undefined) return { sources: files, folder };
  if (files.length < 2) return { sources: [], folder: undefined };
  return { sources: files.slice(0, -1), folder: files[files.length - 1] };
};

/** Adds the judgements of one simple command. Returns true when the program is write-capable. */
const judgeProgram = (
  words: readonly Word[],
  base: string | undefined,
  out: Judgement[],
): boolean => {
  const name = programName(words[0]);
  const args = words.slice(1);
  const judgeAll = (targets: readonly Word[], at: string | undefined = base): void => {
    for (const word of targets) out.push({ kind: "word", word, base: at });
  };
  switch (name) {
    case "sed":
      if (!sedInPlace(args)) return false;
      judgeAll(operands(args, SED_VALUED));
      return true;
    case "tee": {
      const files = operands(args, NONE);
      judgeAll(files);
      return files.length > 0;
    }
    case "cp":
    case "ln":
    case "install":
    case "mv": {
      const { sources, folder } = copyTargets(args);
      if (name === "mv") judgeAll(sources);
      if (folder !== undefined) out.push({ kind: "into", folder, sources, base });
      return true;
    }
    case "rm":
    case "truncate":
    case "chmod":
      judgeAll(operands(args, REMOVE_VALUED));
      return true;
    case "dd": {
      const outputs = args.filter((w) => w.text.startsWith("of=")).map((w) => sliceWord(w, 3));
      judgeAll(outputs);
      return outputs.length > 0;
    }
    case "git":
      return judgeGit(args, base, out);
    case "find":
      return judgeFind(args, base, out);
    case "xargs":
      return judgeXargs(args, base, out);
    default:
      return false;
  }
};

const judgeGit = (args: readonly Word[], base: string | undefined, out: Judgement[]): boolean => {
  let at = base;
  let k = 0;
  while (k < args.length && isFlag(args[k] as Word)) {
    const option = (args[k] as Word).text;
    if (option === "-C") {
      const dir = args[k + 1];
      if (dir === undefined || dir.dynamic) at = undefined;
      else if (isAbsolutePath(dir.text)) at = normalizePath(dir.text);
      else at = at === undefined ? undefined : joinPath(at, dir.text);
      k += 2;
    } else {
      k += ["-c", "--git-dir", "--work-tree", "--namespace"].includes(option) ? 2 : 1;
    }
  }
  const sub = args[k];
  if (sub === undefined || sub.dynamic) return false;
  const rest = args.slice(k + 1);
  if (sub.text === "clean") {
    const paths = operands(rest, new Set(["-e", "--exclude"]));
    const ignored = rest.some((w) => isFlag(w) && !w.text.startsWith("--") && /[xX]/.test(w.text));
    if (paths.length === 0 && ignored) out.push({ kind: "lock-folder", target: "git clean -x" });
    for (const word of paths) out.push({ kind: "word", word, base: at });
    return true;
  }
  const valued = GIT_VALUED.get(sub.text);
  if (valued === undefined) return false;
  for (const word of operands(rest, valued)) out.push({ kind: "word", word, base: at });
  return true;
};

const FIND_EXEC: ReadonlySet<string> = new Set(["-exec", "-execdir", "-ok", "-okdir"]);

const judgeFind = (args: readonly Word[], base: string | undefined, out: Judgement[]): boolean => {
  const isExpression = (w: Word): boolean =>
    !w.dynamic && (w.text.startsWith("-") || w.text === "(" || w.text === "!" || w.text === ")");
  let k = 0;
  const starts: Word[] = [];
  while (k < args.length && !isExpression(args[k] as Word)) starts.push(args[k++] as Word);
  const points = starts.length > 0 ? starts : [literalWord(".")];
  let writes = false;
  let deletes = false;
  for (; k < args.length; k++) {
    const text = (args[k] as Word).text;
    if (text === "-delete") {
      deletes = true;
    } else if (FIND_EXEC.has(text)) {
      let end = k + 1;
      while (end < args.length && ![";", "+"].includes((args[end] as Word).text)) end += 1;
      if (judgeProgram(args.slice(k + 1, end), base, out)) {
        writes = true;
        out.push({ kind: "ask", target: points.map((p) => p.text).join(" ") });
      }
      k = end;
    }
  }
  if (deletes) for (const word of points) out.push({ kind: "word", word, base });
  return writes || deletes;
};

const judgeXargs = (args: readonly Word[], base: string | undefined, out: Judgement[]): boolean => {
  let k = 0;
  while (k < args.length && isFlag(args[k] as Word)) {
    k += XARGS_VALUED.has((args[k] as Word).text) ? 2 : 1;
  }
  const inner = args.slice(k);
  if (!judgeProgram(inner, base, out)) return false;
  out.push({ kind: "ask", target: `xargs ${(inner[0] as Word).text}` });
  return true;
};

const analyse = (command: string, base: string): Judgement[] => {
  const out: Judgement[] = [];
  for (const simple of parseCommand(command, base)) {
    for (const word of simple.writeTargets) out.push({ kind: "word", word, base: simple.base });
    if (runsRefresh(simple.words)) out.push({ kind: "refresh" });
    judgeProgram(simple.words, simple.base, out);
  }
  return out;
};

/** The base to judge a word against, or `undefined` when it cannot be resolved (4.12). */
const effectiveBase = (word: Word, base: string | undefined): string | undefined => {
  if (word.text === "" || word.dynamic) return undefined;
  if (base === undefined) return isAbsolutePath(word.text) ? "/" : undefined;
  return base;
};

/** For a glob whose last segment is only `*` (`test/*`, `.trickortest/*`), the folder text. */
const trailingFolder = (word: Word): string | undefined => {
  const slash = word.text.lastIndexOf("/");
  const last = word.text.slice(slash + 1);
  if (!/^\*+$/.test(last) || !word.unquoted.slice(slash + 1).every(Boolean)) return undefined;
  const folder = word.text.slice(0, Math.max(slash, 0));
  const head: Word = { ...word, text: folder, unquoted: word.unquoted.slice(0, folder.length) };
  if (hasGlob(head)) return undefined;
  return slash === 0 ? "/" : folder === "" ? "." : folder;
};

/** The base name of a word, keeping which characters were unquoted. */
const wordBaseName = (word: Word): Word => {
  let end = word.text.length;
  while (end > 1 && word.text[end - 1] === "/") end -= 1;
  const start = word.text.lastIndexOf("/", end - 1) + 1;
  return {
    text: word.text.slice(start, end),
    unquoted: word.unquoted.slice(start, end),
    dynamic: word.dynamic,
  };
};

/** The word `folder/basename(source)`. */
const childWord = (folder: Word, source: Word): Word => {
  let end = folder.text.length;
  while (end > 0 && folder.text[end - 1] === "/") end -= 1;
  const name = wordBaseName(source);
  return {
    text: `${folder.text.slice(0, end)}/${name.text}`,
    unquoted: [...folder.unquoted.slice(0, end), false, ...name.unquoted],
    dynamic: folder.dynamic || source.dynamic,
  };
};

const resolveIn = (view: CommandView, path: string): string | null =>
  view.resolved.has(path) ? (view.resolved.get(path) ?? null) : path;

/** The paths that a folder must not cover: the files of the lock and every locked file. */
const protectedPaths = (view: CommandView): string[] => {
  const at = (relative: string): string => joinPath(view.lockRoot, relative);
  return [
    ...view.locked,
    ...view.ownFiles,
    at(LOCK_CONFIG_PATH),
    at(MANIFEST_PATH),
    at(LOCKED_FOLDER),
    at(LOCK_FOLDER),
  ];
};

const coversProtected = (dir: string, view: CommandView): boolean =>
  protectedPaths(view).some((path) => isAtOrUnder(path, dir));

const judgeLiteral = (path: string, view: CommandView, display?: string): CommandVerdict => {
  const resolved = resolveIn(view, path);
  if (resolved === null) return ALLOW;
  const shown = reportPath(resolved, view.lockRoot);
  switch (categorisePath(resolved, view)) {
    case "lock-folder":
      return { kind: "deny-lock-folder", target: shown };
    case "own":
      return { kind: "deny", category: "own", path: shown };
    case "locked":
      return { kind: "deny", category: "locked", path: shown };
    case "free":
      return coversProtected(resolved, view) ? { kind: "ask", target: display ?? shown } : ALLOW;
  }
};

const isGlobChar = (word: Word, k: number): boolean =>
  word.unquoted[k] === true && "*?[{".includes(word.text[k] as string);

/** True when a glob can match a protected path, a folder above one, or a path of the lock folders. */
const globCoversProtected = (word: Word, base: string, view: CommandView): boolean => {
  const candidates = new Set<string>();
  for (const path of protectedPaths(view)) {
    for (let p = path; p !== "/" && p !== ""; p = p.slice(0, Math.max(p.lastIndexOf("/"), 1))) {
      candidates.add(p);
    }
  }
  if (matchGlob(word, base, [...candidates]).length > 0) return true;
  let firstGlob = 0;
  while (firstGlob < word.text.length && !isGlobChar(word, firstGlob)) firstGlob += 1;
  const staticDir = joinPath(base, word.text.slice(0, word.text.lastIndexOf("/", firstGlob) + 1));
  const at = (relative: string): string => joinPath(view.lockRoot, relative);
  return isAtOrUnder(staticDir, at(LOCKED_FOLDER)) || isAtOrUnder(staticDir, at(LOCK_FOLDER));
};

const judgeWord = (word: Word, base: string | undefined, view: CommandView): CommandVerdict => {
  const at = effectiveBase(word, base);
  if (at === undefined) return ALLOW;
  if (!hasGlob(word)) return judgeLiteral(joinPath(at, word.text), view);
  const folder = trailingFolder(word);
  if (folder !== undefined) return judgeLiteral(joinPath(at, folder), view, word.text);
  return globCoversProtected(word, at, view) ? { kind: "ask", target: word.text } : ALLOW;
};

const judgeInto = (
  folder: Word,
  sources: readonly Word[],
  base: string | undefined,
  view: CommandView,
): CommandVerdict => {
  const at = effectiveBase(folder, base);
  if (at === undefined || hasGlob(folder)) return judgeWord(folder, base, view);
  const resolved = resolveIn(view, joinPath(at, folder.text));
  if (resolved === null) return ALLOW;
  const isFolder = folder.text.endsWith("/") || view.dirs.has(resolved);
  if (!isFolder) return judgeWord(folder, base, view);
  return strongest(sources.map((source) => judgeWord(childWord(folder, source), base, view)));
};

const denyRank = (verdict: CommandVerdict): number | undefined => {
  switch (verdict.kind) {
    case "deny-lock-folder":
      return 0;
    case "deny-refresh":
      return 1;
    case "deny":
      return verdict.category === "own" ? 2 : 3;
    default:
      return undefined;
  }
};

const denyKey = (verdict: CommandVerdict): string => {
  if (verdict.kind === "deny") return verdict.path;
  if (verdict.kind === "deny-lock-folder") return verdict.target;
  return "";
};

/** Deny beats ask beats allow (4.13); among denies the order of the design, then the path. */
const strongest = (verdicts: readonly CommandVerdict[]): CommandVerdict => {
  const denies = verdicts
    .filter((v) => denyRank(v) !== undefined)
    .sort((a, b) => {
      const byRank = (denyRank(a) as number) - (denyRank(b) as number);
      if (byRank !== 0) return byRank;
      return denyKey(a) < denyKey(b) ? -1 : denyKey(a) > denyKey(b) ? 1 : 0;
    });
  return denies[0] ?? verdicts.find((v) => v.kind === "ask") ?? ALLOW;
};

/**
 * Every path that `classifyCommand` looks up, for the shell to resolve through symbolic links and
 * to test for folders before it builds the view (design, "Components and Interfaces").
 */
export const targetWords = (command: unknown, base: string): TargetWord[] => {
  if (typeof command !== "string") return [];
  const out = new Map<string, TargetWord>();
  const add = (word: Word, at: string | undefined): void => {
    const effective = effectiveBase(word, at);
    if (effective === undefined) return;
    const folder = hasGlob(word) ? trailingFolder(word) : word.text;
    if (folder === undefined) return;
    const path = joinPath(effective, folder);
    if (!out.has(path)) out.set(path, { word: word.text, base: effective, path });
  };
  for (const judgement of analyse(command, base)) {
    if (judgement.kind === "word") add(judgement.word, judgement.base);
    if (judgement.kind !== "into") continue;
    add(judgement.folder, judgement.base);
    for (const source of judgement.sources) {
      add(childWord(judgement.folder, source), judgement.base);
    }
  }
  return [...out.values()];
};

/** The verdict of Layer 2 on a command (Requirement 4.1 to 4.4, 4.8 to 4.13, 4.15 to 4.19). */
export const classifyCommand = (
  command: unknown,
  base: string,
  view: CommandView,
): CommandVerdict => {
  if (typeof command !== "string") return { kind: "not-understood" };
  return strongest(analyse(command, base).map((judgement) => verdictOf(judgement, view)));
};

const verdictOf = (judgement: Judgement, view: CommandView): CommandVerdict => {
  switch (judgement.kind) {
    case "word":
      return judgeWord(judgement.word, judgement.base, view);
    case "into":
      return judgeInto(judgement.folder, judgement.sources, judgement.base, view);
    case "ask":
      return { kind: "ask", target: judgement.target };
    case "lock-folder":
      return { kind: "deny-lock-folder", target: judgement.target };
    case "refresh":
      return { kind: "deny-refresh" };
  }
};
