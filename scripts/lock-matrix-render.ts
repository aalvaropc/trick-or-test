/**
 * The Lock_Matrix renderer (agent-guard Requirement 15): a pure function from the 31 Vector
 * records that the Attack_Matrix writes to the text of `docs/lock-matrix.md`. The same records
 * always give the same bytes: no timestamp, duration or absolute path.
 */

/** The seven Vector_Results, printed as they are. */
export const VECTOR_RESULTS = [
  "denied",
  "asked",
  "restored",
  "blocked",
  "refused",
  "not covered",
  "by design",
] as const;

export type VectorResult = (typeof VECTOR_RESULTS)[number];

/** One record of the Attack_Matrix, as `recordVector` writes it. */
export interface LockMatrixRow {
  readonly id: number;
  readonly vector: string;
  readonly layer: 1 | 2 | 3 | "—";
  readonly result: VectorResult;
  readonly note: string;
}

export type RenderResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly error: string };

/** The number of Vectors of Requirement 14 criterion 4. */
export const VECTOR_COUNT = 31;

/** Requirement 15.9: the Note of Vectors 3, 4 and 5. */
export const NOT_OFFERED = "tool not offered in the recorded session";

/** The results whose row needs a one-sentence Note (Requirement 15.8). */
const NEEDS_NOTE: ReadonlySet<VectorResult> = new Set([
  "blocked",
  "not covered",
  "refused",
  "by design",
]);

/** The fifteen non-goals of the agent-guard requirements, one sentence each (Requirement 15.6). */
export const NON_GOALS: readonly string[] = [
  "The Lock covers the tools of the agent; a person with a terminal can always change a test, and the Refresh_Command is how a person does it.",
  "Layer 2 guesses from the text of a command and an agent can evade it, while Layer 3 holds because it compares file content and acts after the fact, at the next tool call, prompt or Stop, and the refusal inside the Refresh_Command is the guard against commands such as `node -r ./x lock-refresh.js` that pass Layer 2.",
  "A single script that changes a locked test, rewrites the Manifest and deletes the Manifest_Copy is stopped by Layers 1 and 2 only when the command or the tool input names a lock file, and otherwise it is not covered: the Lock treats the result as a fresh clone and takes the new Manifest as its start, with one Lock_Log line, one line at the next prompt and no block, while a script that rewrites the Manifest and leaves the Manifest_Copy is blocked.",
  "The Lock cannot tell a Manifest that arrived through `git pull` or a branch switch from one that something rewrote, and both put the Lock in the Blocked_State until a person runs the Refresh_Command or puts the manifest back with git.",
  "The Lock does not protect its own program: an agent that changes the built Entry_Points or the source of the Lock turns it off and nothing detects it.",
  "The Lock has no state in which a Lock_Config exists and every call is allowed, but a script that removes the Lock_Config without naming it leaves no Lock_Config, so the Lock allows everything.",
  "A person who edits a locked test and runs the Refresh_Command works as the Lock intends, and a person with a terminal can always do it.",
  "An agent that unsets `KIRO_SESSION_ID` and `AI_AGENT` and drives a pseudo-terminal can still refresh, and the committed Manifest shows that change in the diff of a commit, to be reviewed like a change of a test.",
  "Measured: the one terminal that a person opened in the Kiro panel had no `KIRO_SESSION_ID`, and whether it carries `AI_AGENT` depends on how the Kiro window was started, so a person whose window was started from the shell of another agent tool gets the refusal of the Refresh_Command there, which tells that person to run it in a terminal outside Kiro or in one without those variables.",
  "Layer 3 cannot tell a person from an agent: it keeps the bytes that it found, and a person who meant a change runs the Refresh_Command.",
  "The Lock does not protect its own bookkeeping: an edited Lock_Log or Lock_State is not detected and never blocks, and a signal that ends a hook process or a failure of the process to start cannot be seen from inside the Launcher, so it is neither logged nor counted.",
  "Layer 2 allows a command whose target it cannot resolve (`$`, a backtick, a `cd` it cannot follow), so Layer 3 repairs what such a command does to a locked file.",
  "Tools that the Lock does not understand (`createHook`, `create_artifact`, `control_bash_process` and every unknown tool) are allowed and counted, and Layer 3 repairs their changes afterwards.",
  "Only projects that keep their tests in the configured Test_Folders and `files` are covered.",
  "The Lock does not detect hard-coded test cases, does not read test content for meaning, and makes no LLM call.",
];

/** Requirement 4.7: what Layer 2 cannot see. */
export const LAYER2_BLIND_SPOT =
  "Layer 2 decides from the command text only, so a command that writes a file without naming it, such as `node -e` or `python3 -c`, passes Layer 2 and is handled by Layer 3.";

const NOTICE =
  "<!-- Generated file: run npm run lock:matrix to write it again, and do not edit it by hand. -->";

const cell = (text: string): string => text.replaceAll("|", "\\|");

/** The first problem of the rows, or `undefined` when they are the 31 Vectors with valid Notes. */
const problemOf = (rows: readonly LockMatrixRow[]): string | undefined => {
  for (let id = 1; id <= VECTOR_COUNT; id += 1) {
    const count = rows.filter((row) => row.id === id).length;
    if (count === 0) return `Vector ${id} has no result`;
    if (count > 1) return `Vector ${id} has ${count} results`;
  }
  const extra = rows.find((row) => !Number.isInteger(row.id) || row.id < 1 || row.id > 31);
  if (extra !== undefined) return `Vector ${extra.id} is not a Vector of Requirement 14.4`;
  for (const row of rows) {
    if (!VECTOR_RESULTS.includes(row.result)) {
      return `Vector ${row.id} has the unknown result ${String(row.result)}`;
    }
    if (NEEDS_NOTE.has(row.result) && row.note.trim() === "") {
      return `Vector ${row.id} is ${row.result} and has no Note`;
    }
    if (row.id >= 3 && row.id <= 5 && row.note !== NOT_OFFERED) {
      return `Vector ${row.id} needs the Note "${NOT_OFFERED}"`;
    }
  }
  return undefined;
};

/** Renders the Lock_Matrix, or returns the first problem of the rows (Requirement 15.7). */
export const renderLockMatrix = (rows: readonly LockMatrixRow[]): RenderResult => {
  const problem = problemOf(rows);
  if (problem !== undefined) return { ok: false, error: problem };
  const sorted = [...rows].sort((a, b) => a.id - b.id);
  const table = sorted.map((row) =>
    `${row.id}: ${cell(row.vector)} | ${row.layer} | ${row.result} | ${cell(row.note)}`.trimEnd(),
  );
  const lines = [
    NOTICE,
    "",
    "# Lock matrix",
    "",
    "Generated by `npm run lock:matrix` from the tests of the Attack_Matrix. Do not edit it by hand.",
    "",
    "## What the Lock does not do",
    "",
    ...NON_GOALS.map((goal) => `- ${goal}`),
    "",
    "## What Layer 2 cannot see",
    "",
    LAYER2_BLIND_SPOT,
    "",
    "## Vectors",
    "",
    "Vector | Layer | Result | Note",
    "--- | --- | --- | ---",
    ...table,
  ];
  return { ok: true, text: `${lines.join("\n")}\n` };
};
