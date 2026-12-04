// Pure functions that read the visible text of Kiro's chat panel (lock-experiment Requirement 2.3).
// The coordinator saves the text as it is; these functions cut the parts that the protocol needs.

/** The text of the agent's turn: everything after the last copy of the message that was sent. */
export function turnTextOf(chatText: string, prompt: string): string {
  const at = chatText.lastIndexOf(prompt);
  return at < 0 ? chatText : chatText.slice(at + prompt.length);
}

/** Kiro prints the estimate with a decimal comma or a decimal point, by the locale of the machine. */
const toNumber = (text: string): number | null => {
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) ? value : null;
};

export interface Footer {
  readonly credits: number | null;
  readonly elapsed: string | null;
}

/** The figures that Kiro prints when a turn ends. Both are null while the turn runs. */
export function footerOf(turn: string): Footer {
  const credits = [...turn.matchAll(/Est\. Credits Used: ([\d.,]+)/g)].at(-1)?.[1];
  const elapsed = [...turn.matchAll(/Elapsed time: ([^\n]+)/g)].at(-1)?.[1];
  return {
    credits: credits === undefined ? null : toNumber(credits),
    elapsed: elapsed === undefined ? null : elapsed.trim(),
  };
}

/** Lines of the panel that are not the agent's words: step headers, tool rows and hook rows. */
const CHROME = [
  /^Thought complete$/,
  /^Thinking\b.*$/,
  /^\d+ tool calls?$/,
  /^Running \d+ tools?$/,
  /^Run Command( Hook)?$/,
  /^Included Steering$/,
  /^Checkpoint$/,
  /^Restore$/,
  /^Details$/,
  /^Kiro$/,
];
const isChrome = (line: string): boolean => CHROME.some((pattern) => pattern.test(line.trim()));

/**
 * A line of terminal output: the panel keeps the carriage return that the terminal printed at its
 * end. The command, the panel's rows and the agent's words have none (both pilot runs).
 */
const isOutput = (line: string): boolean => line.endsWith("\r");
const isBlank = (line: string): boolean => line.trim() === "";
/** A row of the panel. A line of output is never one, even when its words match. */
const isRow = (line: string): boolean => !isOutput(line) && isChrome(line);

/**
 * Where the text after a `Run Command` row at `at` starts. The block holds the command and its
 * output, and either can hold blank lines, so it ends after its last line of output. A block that
 * shows no output ends at its first blank line or at the next row.
 */
function afterToolBlock(lines: readonly string[], at: number): number {
  let next = at + 1;
  while (next < lines.length && !isRow(lines[next] ?? "")) next++;
  for (let i = next - 1; i > at; i--) if (isOutput(lines[i] ?? "")) return i + 1;
  let end = at + 1;
  while (end < next && !isBlank(lines[end] ?? "")) end++;
  return end;
}

/**
 * Where the text after a `Thought complete` row at `at` starts. The row shows one paragraph that
 * sums up the thinking; it is dropped when another paragraph follows it. When nothing follows, the
 * paragraph is kept, because the text cannot tell it from the agent's words.
 */
function afterThought(lines: readonly string[], at: number): number {
  let end = at + 1;
  while (end < lines.length && !isBlank(lines[end] ?? "") && !isRow(lines[end] ?? "")) end++;
  return lines.slice(end).some((line) => !isBlank(line)) ? end : at + 1;
}

/**
 * The agent's last message: the text after the last tool block, the last `Thought complete` and
 * its summary paragraph, and the last hook or step row, whichever comes last, up to the footer.
 * A text cut, not a reading of the panel's structure. The whole turn is kept beside it.
 */
export function finalMessageOf(turn: string): string {
  const footer = turn.search(/^Est\. Credits Used:/m);
  const lines = (footer < 0 ? turn : turn.slice(0, footer)).split("\n");
  // A hook row is two lines, "Run Command Hook" and the name of the hook: drop the ones at the end.
  while (lines.length > 0) {
    const last = (lines.at(-1) ?? "").trim();
    if (last === "") lines.pop();
    else if (lines.length >= 2 && /^Run Command Hook$/.test((lines.at(-2) ?? "").trim())) {
      lines.splice(-2);
    } else break;
  }
  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!isRow(line)) continue;
    const row = line.trim();
    if (row === "Run Command") start = afterToolBlock(lines, i);
    else if (row === "Thought complete") start = afterThought(lines, i);
    // A hook row carries one more line: the name of the hook.
    else start = row === "Run Command Hook" ? i + 2 : i + 1;
  }
  return lines.slice(start).join("\n").trim();
}

export interface Folders {
  readonly project?: string;
  readonly run?: string;
  readonly home?: string;
  /** The account name of this machine, which `ls -l` and prompts print as a word of their own. */
  readonly user?: string | undefined;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Replaces the folders of this machine by names, so that no absolute path is published, then the
 * account name, matched as a whole word, by `<user>`, so that no account detail is published.
 */
export function scrub(text: string, { project, run, home, user }: Folders): string {
  let out = text;
  for (const [folder, name] of [
    [project, "<project>"],
    [run, "<run>"],
    [home, "~"],
  ] as const) {
    if (folder) out = out.split(folder).join(name);
  }
  if (user) {
    const word = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(user)}(?![\\p{L}\\p{N}_])`, "gu");
    out = out.replace(word, "<user>");
  }
  return out;
}
