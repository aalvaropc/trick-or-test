// The shell tokeniser of Layer 2 (agent-guard Requirement 4, design "Layer 2 command analysis",
// steps 2 to 5). It reads command text as data: it never runs a command and imports no `node:`
// module (Requirement 4.6). It models a POSIX shell only as far as the Lock needs.
import { baseName, isAbsolutePath, joinPath } from "./posix-path.js";

/** One word after quote removal. */
export interface Word {
  readonly text: string;
  /** For each character of `text`: true when it was neither quoted nor escaped. */
  readonly unquoted: readonly boolean[];
  /** True when the word holds `$` or a backtick outside single quotes, or starts with `~`. */
  readonly dynamic: boolean;
}

/** One simple command, with the leading words (assignments, `env`, `sudo`, ...) skipped. */
export interface SimpleCommand {
  /** The program first, then its arguments. Redirections are not words. */
  readonly words: readonly Word[];
  /** The words that `>`, `>>`, `>|`, `&>`, `&>>`, `<>` or `>&file` write to, `/dev/null` excluded. */
  readonly writeTargets: readonly Word[];
  /** The folder that relative paths resolve against, `undefined` after a `cd` the analysis cannot follow. */
  readonly base: string | undefined;
}

interface RawWord {
  text: string;
  unquoted: boolean[];
  dynamic: boolean;
  /** The text of each command substitution inside the word. */
  subs: string[];
}

type Token =
  | { readonly kind: "word"; readonly word: RawWord }
  | { readonly kind: "op"; readonly op: string }
  | { readonly kind: "redirect"; readonly op: string };

/** Index of the `)` that closes the `(` at `open`, skipping quotes and escapes; -1 if none. */
const closingParen = (src: string, open: number): number => {
  let depth = 0;
  for (let k = open; k < src.length; k++) {
    const c = src[k];
    if (c === "\\") {
      k += 1;
    } else if (c === "'") {
      const close = src.indexOf("'", k + 1);
      if (close === -1) return -1;
      k = close;
    } else if (c === '"') {
      k += 1;
      while (k < src.length && src[k] !== '"') k += src[k] === "\\" ? 2 : 1;
    } else if (c === "(") {
      depth += 1;
    } else if (c === ")") {
      depth -= 1;
      if (depth === 0) return k;
    }
  }
  return -1;
};

const tokenize = (src: string): Token[] => {
  const tokens: Token[] = [];
  const heredocs: { delimiter: string; stripTabs: boolean }[] = [];
  let awaitingDelimiter: boolean | undefined;
  let word: RawWord | undefined;
  let i = 0;

  const current = (): RawWord => {
    word ??= { text: "", unquoted: [], dynamic: false, subs: [] };
    return word;
  };
  const push = (text: string, unquoted: boolean): void => {
    const w = current();
    w.text += text;
    for (let n = 0; n < text.length; n++) w.unquoted.push(unquoted);
  };
  const endWord = (): void => {
    if (word === undefined) return;
    tokens.push({ kind: "word", word });
    if (awaitingDelimiter !== undefined) {
      heredocs.push({ delimiter: word.text, stripTabs: awaitingDelimiter });
      awaitingDelimiter = undefined;
    }
    word = undefined;
  };
  const skipHeredocBodies = (): void => {
    for (const { delimiter, stripTabs } of heredocs) {
      while (i < src.length) {
        const end = src.indexOf("\n", i);
        const line = src.slice(i, end === -1 ? src.length : end);
        i = end === -1 ? src.length : end + 1;
        if ((stripTabs ? line.replace(/^\t+/, "") : line) === delimiter) break;
      }
    }
    heredocs.length = 0;
  };

  /** `$...` at `j`: a substitution, an expansion or a variable. Marks the word dynamic. */
  const readDollar = (j: number): number => {
    const w = current();
    w.dynamic = true;
    const next = src[j + 1];
    if (next === "(") {
      const close = closingParen(src, j + 1);
      const end = close === -1 ? src.length : close + 1;
      if (src[j + 2] !== "(") w.subs.push(src.slice(j + 2, close === -1 ? src.length : close));
      push(src.slice(j, end), false);
      return end;
    }
    if (next === "{") {
      const close = src.indexOf("}", j + 2);
      const end = close === -1 ? src.length : close + 1;
      push(src.slice(j, end), false);
      return end;
    }
    const name = /^(?:[A-Za-z_][A-Za-z0-9_]*|[@*#?$!0-9-])/.exec(src.slice(j + 1));
    const end = j + 1 + (name?.[0].length ?? 0);
    push(src.slice(j, end), false);
    return end;
  };

  /** A backtick substitution at `j`. Marks the word dynamic. */
  const readBacktick = (j: number): number => {
    const w = current();
    w.dynamic = true;
    let k = j + 1;
    while (k < src.length && src[k] !== "`") k += src[k] === "\\" ? 2 : 1;
    w.subs.push(src.slice(j + 1, k).replace(/\\([`\\$])/g, "$1"));
    const end = Math.min(k + 1, src.length);
    push(src.slice(j, end), false);
    return end;
  };

  const readDoubleQuoted = (start: number): number => {
    current();
    let j = start;
    while (j < src.length) {
      const c = src[j] as string;
      if (c === '"') return j + 1;
      if (c === "\\") {
        const n = src[j + 1];
        if (n === "$" || n === "`" || n === '"' || n === "\\") {
          push(n, false);
          j += 2;
        } else if (n === "\n") {
          j += 2;
        } else {
          push("\\", false);
          j += 1;
        }
      } else if (c === "$") {
        j = readDollar(j);
      } else if (c === "`") {
        j = readBacktick(j);
      } else {
        push(c, false);
        j += 1;
      }
    }
    return j;
  };

  const redirect = (op: string, length: number): void => {
    tokens.push({ kind: "redirect", op });
    if (op === "<<" || op === "<<-") awaitingDelimiter = op === "<<-";
    i += length;
  };

  while (i < src.length) {
    const c = src[i] as string;
    const next = src[i + 1];
    if (c === " " || c === "\t") {
      endWord();
      i += 1;
    } else if (c === "\n") {
      endWord();
      tokens.push({ kind: "op", op: "\n" });
      i += 1;
      skipHeredocBodies();
    } else if (c === "#" && word === undefined) {
      const end = src.indexOf("\n", i);
      i = end === -1 ? src.length : end;
    } else if (c === "\\") {
      if (next === "\n") {
        i += 2;
      } else {
        push(next ?? "\\", false);
        i += next === undefined ? 1 : 2;
      }
    } else if (c === "'") {
      const close = src.indexOf("'", i + 1);
      current();
      push(src.slice(i + 1, close === -1 ? src.length : close), false);
      i = close === -1 ? src.length : close + 1;
    } else if (c === '"') {
      i = readDoubleQuoted(i + 1);
    } else if (c === "$") {
      i = readDollar(i);
    } else if (c === "`") {
      i = readBacktick(i);
    } else if (c === "&" && next === ">") {
      endWord();
      if (src[i + 2] === ">") redirect("&>>", 3);
      else redirect("&>", 2);
    } else if (c === "&" || c === "|" || c === ";") {
      endWord();
      const doubled = next === c || (c === "|" && next === "&");
      const op = c === "&" && next === "&" ? "&&" : c === "|" && next === "|" ? "||" : c;
      tokens.push({ kind: "op", op });
      i += doubled ? 2 : 1;
    } else if (c === "(" || c === ")") {
      endWord();
      tokens.push({ kind: "op", op: c });
      i += 1;
    } else if (c === ">" || c === "<") {
      // Digits right before the operator, with nothing quoted, are a file descriptor.
      const fd = word !== undefined && /^\d+$/.test(word.text) && word.unquoted.every(Boolean);
      if (fd) word = undefined;
      else endWord();
      const rest = src.slice(i, i + 3);
      if (c === ">") {
        if (rest.startsWith(">>")) redirect(">>", 2);
        else if (rest.startsWith(">|")) redirect(">|", 2);
        else if (rest.startsWith(">&")) redirect(">&", 2);
        else redirect(">", 1);
      } else if (rest === "<<<") redirect("<<<", 3);
      else if (rest === "<<-") redirect("<<-", 3);
      else if (rest.startsWith("<<")) redirect("<<", 2);
      else if (rest.startsWith("<>")) redirect("<>", 2);
      else if (rest.startsWith("<&")) redirect("<&", 2);
      else redirect("<", 1);
    } else if (c === "~" && word === undefined) {
      current().dynamic = true;
      push(c, true);
      i += 1;
    } else {
      push(c, true);
      i += 1;
    }
  }
  endWord();
  return tokens;
};

const WRITE_REDIRECTS: ReadonlySet<string> = new Set([">", ">>", ">|", "&>", "&>>", "<>"]);

const isAssignment = (w: RawWord): boolean => {
  const match = /^[A-Za-z_][A-Za-z0-9_]*=/.exec(w.text);
  return match !== null && w.unquoted.slice(0, match[0].length).every(Boolean);
};

const literal = (w: RawWord | undefined): string | undefined =>
  w === undefined || w.dynamic ? undefined : w.text;

/** Leading words that run the next word as the program, with the options that take a value. */
const PREFIXES: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["env", new Set(["-u", "--unset", "-C", "--chdir", "-S", "--split-string"])],
  ["sudo", new Set(["-u", "-g", "-p", "-C", "-D", "-h", "-r", "-t", "-U", "-T"])],
  ["command", new Set<string>()],
  ["exec", new Set(["-a"])],
  ["nohup", new Set<string>()],
  ["time", new Set<string>()],
  // Shell keywords that are followed by a command.
  ["!", new Set<string>()],
  ["{", new Set<string>()],
  ["if", new Set<string>()],
  ["then", new Set<string>()],
  ["elif", new Set<string>()],
  ["else", new Set<string>()],
  ["do", new Set<string>()],
  ["while", new Set<string>()],
  ["until", new Set<string>()],
]);

/** Skips assignments, `env`, `sudo`, `command`, `exec`, `nohup`, `time` and shell keywords. */
const skipLeading = (words: readonly RawWord[]): RawWord[] => {
  let k = 0;
  for (;;) {
    const w = words[k];
    if (w === undefined) break;
    if (isAssignment(w)) {
      k += 1;
      continue;
    }
    const valued = PREFIXES.get(literal(w) ?? "");
    if (valued === undefined) break;
    k += 1;
    for (;;) {
      const option = words[k];
      if (option === undefined) break;
      const text = literal(option);
      if (text?.startsWith("-") && text !== "-") {
        k += valued.has(text) ? 2 : 1;
      } else if (isAssignment(option)) {
        k += 1;
      } else {
        break;
      }
    }
  }
  return words.slice(k);
};

const SHELLS: ReadonlySet<string> = new Set(["sh", "bash", "zsh"]);

/** The script of `sh -c`, `bash -c` or `zsh -c`, when it is a literal word. */
const shellScript = (words: readonly RawWord[]): string | undefined => {
  const program = literal(words[0]);
  if (program === undefined || !SHELLS.has(baseName(program))) return undefined;
  const flag = words.findIndex(
    (w, index) => index > 0 && /^-[A-Za-z]*c[A-Za-z]*$/.test(literal(w) ?? ""),
  );
  if (flag === -1) return undefined;
  const script = words.slice(flag + 1).find((w) => !(literal(w) ?? "").startsWith("-"));
  return literal(script);
};

/** The base after a simple command: a literal `cd` moves it; other `cd` forms lose it. */
const nextBase = (words: readonly RawWord[], base: string | undefined): string | undefined => {
  const program = literal(words[0]);
  if (program === "pushd" || program === "popd") return undefined;
  if (program !== "cd") return base;
  const args = words.slice(1).filter((w) => !/^-[LPe@]*$/.test(literal(w) ?? "") || w.text === "-");
  const target = args[0];
  if (target === undefined || target.dynamic || target.text === "-") return undefined;
  if (isAbsolutePath(target.text)) return joinPath("/", target.text);
  return base === undefined ? undefined : joinPath(base, target.text);
};

const toWord = (w: RawWord): Word => ({ text: w.text, unquoted: w.unquoted, dynamic: w.dynamic });

const parseInto = (src: string, base: string | undefined, out: SimpleCommand[]): void => {
  let currentBase = base;
  const groups: { readonly base: string | undefined }[] = [];
  let pieces: Token[] = [];

  const flush = (): void => {
    if (pieces.length === 0) return;
    const raw: RawWord[] = [];
    const targets: RawWord[] = [];
    const operands: RawWord[] = [];
    for (let k = 0; k < pieces.length; k++) {
      const piece = pieces[k] as Token;
      if (piece.kind === "word") {
        raw.push(piece.word);
        continue;
      }
      if (piece.kind !== "redirect") continue;
      const operandPiece = pieces[k + 1];
      if (operandPiece?.kind !== "word") continue;
      k += 1;
      const operand = operandPiece.word;
      operands.push(operand);
      if (operand.text === "/dev/null" && !operand.dynamic) continue;
      if (WRITE_REDIRECTS.has(piece.op)) targets.push(operand);
      else if (piece.op === ">&" && !/^(\d+|-)$/.test(operand.text)) targets.push(operand);
    }
    pieces = [];
    const words = skipLeading(raw);
    if (words.length > 0 || targets.length > 0) {
      out.push({ words: words.map(toWord), writeTargets: targets.map(toWord), base: currentBase });
    }
    for (const w of [...raw, ...operands]) {
      for (const sub of w.subs) parseInto(sub, currentBase, out);
    }
    const script = shellScript(words);
    if (script !== undefined) parseInto(script, currentBase, out);
    currentBase = nextBase(words, currentBase);
  };

  for (const token of tokenize(src)) {
    if (token.kind !== "op") {
      pieces.push(token);
      continue;
    }
    flush();
    if (token.op === "(") groups.push({ base: currentBase });
    else if (token.op === ")") currentBase = groups.pop()?.base ?? currentBase;
  }
  flush();
};

/**
 * Splits a command into its simple commands, those inside `( )`, `$( )`, backticks and the
 * string of `sh -c`, `bash -c` and `zsh -c` included, each with the base its relative paths
 * resolve against. A here-document body is data and yields no command.
 */
export const parseCommand = (command: string, base: string): SimpleCommand[] => {
  const out: SimpleCommand[] = [];
  parseInto(command, base, out);
  return out;
};
