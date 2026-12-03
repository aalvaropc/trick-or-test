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
 * The agent's last message: the text between the last step header or tool row and the footer.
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
    if (!isChrome(line)) continue;
    // A command row and a hook row carry one more line: the command, or the name of the hook.
    start = /^Run Command( Hook)?$/.test(line.trim()) ? i + 2 : i + 1;
  }
  return lines.slice(start).join("\n").trim();
}

export interface Folders {
  readonly project?: string;
  readonly run?: string;
  readonly home?: string;
}

/** Replaces the folders of this machine by names, so that no absolute path is published. */
export function scrub(text: string, { project, run, home }: Folders): string {
  let out = text;
  for (const [folder, name] of [
    [project, "<project>"],
    [run, "<run>"],
    [home, "~"],
  ] as const) {
    if (folder) out = out.split(folder).join(name);
  }
  return out;
}
