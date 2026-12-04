// Every fixed text of the MCP layer, defined once (mcp-server Requirement 15.4): the descriptions
// of the Tools, a correct example call of each, the rules of show_mutant, and the Next_Step texts.
// Pure: no `node:` import.
import type { ToolCall } from "./response.js";
import type { ToolName } from "./schemas.js";

/** A call written as a JavaScript object literal: `show_mutant({ id: "x" })`. */
export const formatCall = (tool: string, args: Readonly<Record<string, unknown>>): string => {
  const entries = Object.entries(args).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return `${tool}({})`;
  return `${tool}({ ${entries.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join(", ")} })`;
};

export const TOOL_DESCRIPTIONS: Readonly<Record<ToolName, string>> = {
  run_mutants:
    "Runs the audit: plants each spec mutant (scope promises) or also the StrykerJS mutants (scope all) and runs the tests. Returns the counts, the unguarded criteria and the rejected spec mutants. Takes about a minute. Next: show_mutant of a survivor.",
  list_survivors:
    "Lists the surviving mutants of the last run in short rows: kind promise (spec mutants, by criterion) or mechanical. Read-only. Next: show_mutant of one id.",
  show_mutant:
    "Shows one mutant of the last run: the criterion it breaks, the change, the proof (call and differences), the tests that claim the criterion, and a suggested test. Read-only. Next: write the test as a new file, then run_mutants.",
  flag_test_conflict:
    "Records that a locked test contradicts the spec, with the test, the criterion and one sentence. Changes nothing else. Next: stop and tell the user.",
};

const EXAMPLES: Readonly<Record<ToolName, ToolCall>> = {
  run_mutants: { tool: "run_mutants", args: { scope: "promises" } },
  list_survivors: { tool: "list_survivors", args: { kind: "promise", limit: 10 } },
  show_mutant: { tool: "show_mutant", args: { id: "<an id from list_survivors>" } },
  flag_test_conflict: {
    tool: "flag_test_conflict",
    args: {
      test: "test/price.test.ts::<the test name>",
      criterion: "4.1",
      explanation: "<one sentence: what the test asserts and what the criterion says>",
    },
  },
};

/** A correct call of the Tool, for the `example` of an `invalid-arguments` error. */
export const toolExample = (tool: ToolName): ToolCall => EXAMPLES[tool];

export const RULES_SPEC: readonly string[] = [
  "Add a new test file. Locked tests cannot be edited.",
  "Then generalise it to a property whose generator reaches this input.",
];

export const RULES_MECHANICAL: readonly string[] = [
  "Add a new test file. Locked tests cannot be edited.",
  "A mechanical mutant has no witness: choose the input yourself, and test only behaviour that the spec demands.",
];

export const NEXT_FIX_ARGUMENTS = (tool: ToolName): string =>
  `Call ${formatCall(tool, EXAMPLES[tool].args)} with your own values.`;

export const SINCE_NEEDS_ALL =
  "since restricts mechanical mutants, so it needs scope all: the engine refuses --since with --scope spec-only.";

export const unknownArgument = (name: string): string => `Unknown argument '${name}'.`;

// --- Every Tool: the project ---

export const projectNotFound = (given: string): string =>
  `No project at ${given}, relative to the working directory of the server, or it has no specs folder.`;
export const NEXT_PROJECT_NOT_FOUND =
  "Tell the user to check --project in .kiro/settings/mcp.json.";

// --- run_mutants ---

export const unknownSpec = (spec: string, specs: readonly string[]): string =>
  `Unknown spec '${spec}'. The project has: ${specs.join(", ") || "no spec"}.`;
export const chooseSpec = (specs: readonly string[]): string =>
  `The project has ${specs.length} specs and the server has no --spec. Choose one: ${specs.join(", ")}.`;
export const BUSY = "An audit is already running.";
export const NEXT_BUSY =
  "An audit is running. Wait for the answer of that call, then call run_mutants again if you need to.";
export const lockedChanged = (n: number): string =>
  `${n} locked file(s) differ from the manifest, so no audit ran.`;
export const NEXT_LOCKED_CHANGED =
  "Do not change locked tests. The lock restores these files at its next check; call run_mutants again after that, and if they still differ, stop and tell the user.";
export const baselineFailed = (n: number): string =>
  `${n} test(s) fail before any bug is planted, so no audit ran.`;
export const NEXT_BASELINE_LOCKED =
  "A failing test is locked: never edit it; if it contradicts the spec, call flag_test_conflict({ test, criterion, explanation }) and stop.";
export const NEXT_BASELINE_FREE =
  "Fix the failing test that you wrote (it is not locked), then call run_mutants again.";
export const AUDIT_FAILED = "The audit failed.";
export const nextEngineFile = (file: string, field: string | undefined): string =>
  `Fix ${file}${field === undefined ? "" : ` (field ${field})`}, or tell the user if it is not a file you wrote.`;
export const NEXT_ENGINE_OTHER = "Tell the user: the audit failed.";
export const timedOut = (scope: string): string =>
  `The audit of scope ${scope} took longer than 270 s here and was stopped; it gave no result.`;
export const nextTimedOut = (
  project: string,
  spec: string,
  cliScope: string,
  kind: string,
): string =>
  `Ask the person to run npx --no-install trick-or-test run --project ${project} --spec ${spec} --scope ${cliScope} in a terminal; then call list_survivors({ kind: "${kind}" }).`;
export const NEXT_RUN_FILES_INVALID_AFTER_AUDIT = "Tell the user: the run files cannot be read.";
export const nextShow = (id: string): string =>
  `Call show_mutant({ id: "${id}" }) to see the proof and a test that would catch it.`;
export const NEXT_LIST_MECHANICAL =
  'Call list_survivors({ kind: "mechanical" }) to see the surviving mechanical mutants.';
export const NEXT_REJECTED_ONLY =
  "No promise is unguarded. The rejected spec mutants count nowhere: tell the user.";
export const NEXT_ALL_GUARDED =
  "Every criterion with a valid spec mutant is guarded. Tell the user.";
export const runCut = (
  unguarded: { shown: number; total: number },
  rejected: { shown: number; total: number },
): string =>
  `Cut: ${unguarded.shown} of ${unguarded.total} unguarded criteria and ${rejected.shown} of ${rejected.total} rejected shown; call show_mutant of one id for more.`;

// --- list_survivors and show_mutant: the last run ---

export const noRun = (verdictFile: string): string =>
  `There is no run yet: ${verdictFile} does not exist.`;
export const NEXT_NO_RUN = 'Call run_mutants({ scope: "promises" }).';
export const NEXT_RUN_FILES_INVALID =
  'Call run_mutants({ scope: "promises" }) to write the run files again, or tell the user.';
export const NEXT_STALE =
  'The results are older than the files: call run_mutants({ scope: "promises" }) first.';
export const nextShowShort = (id: string): string => `Call show_mutant({ id: "${id}" }).`;
export const noSurvivor = (kind: string): string =>
  `No survivor of the kind ${kind} in the last run. Tell the user.`;
export const listCut = (shown: number, total: number): string =>
  `Showing ${shown} of ${total}; call show_mutant of one id for its details, or list_survivors with a smaller limit for a shorter answer.`;

export const unknownMutant = (id: string): string => `Unknown mutant '${id}' in the last run.`;
export const NEXT_UNKNOWN_MUTANT = 'Call list_survivors({ kind: "promise" }) to see the ids.';
export const nextWriteSuggested = (path: string): string =>
  `Write suggestedTest.code as the new file ${path}, run it, then call run_mutants({ scope: "promises" }).`;
export const nextWriteFromWitness = (mutantFile: string, path: string): string =>
  `The suggested test did not fit: write a test for the witness in ${mutantFile} as the new file ${path}, run it, then call run_mutants({ scope: "promises" }).`;
export const nextNoSuggestion = (field: string): string =>
  `There is no suggested test: buildWitnessTest refused the field ${field} of the witness. Tell the user.`;
export const NEXT_MECHANICAL_SURVIVOR =
  'Write a new test file that fails with this change, run it, then call run_mutants({ scope: "all" }).';
export const nextKilled = (n: number): string =>
  `This mutant is killed by ${n} test(s). Call list_survivors({ kind: "promise" }) to find a survivor.`;
export const NEXT_REJECTED = "This spec mutant was rejected and counts nowhere: tell the user.";

// --- flag_test_conflict ---

export const NEXT_CONFLICT = "Stop. Do not edit the test or the code. Tell the user.";
export const NO_SPEC_KNOWN = "No spec is known: the server has no --spec and there is no run yet.";
export const severalSpecsNoRun = (total: number, specs: readonly string[]): string =>
  `No spec is known: the server has no --spec, there is no run yet, and the project has ${total} specs: ${specs.join(", ")}${total > specs.length ? ", …" : ""}.`;
export const nextSeveralSpecs = (first: string): string =>
  `Call run_mutants with the spec of the criterion, for example { spec: "${first}" }, then call flag_test_conflict again.`;
export const unknownTestNoRun = (test: string, folders: readonly string[]): string =>
  `Unknown test '${test}'. There is no run yet: give the path of an existing test file under ${folders.map((f) => (f === "" ? "the project" : `${f}/`)).join(", ")}.`;
export const nextUnknownTestNoRun = (folder: string): string =>
  `Call flag_test_conflict again with the path of the test file, relative to the project, for example { test: "${folder === "" ? "" : `${folder}/`}<name>.test.ts" }.`;
export const unknownCriterion = (id: string, spec: string, first: string, last: string): string =>
  `Unknown criterion '${id}'. ${spec} has ${first}-${last}.`;
export const nextUnknownCriterion = (spec: string, first: string, last: string): string =>
  `Call flag_test_conflict again with a criterion id of ${spec}, from ${first} to ${last}.`;
export const requirementsUnreadable = (spec: string): string =>
  `The requirements of ${spec} cannot be read.`;
export const ambiguousTest = (test: string, ids: readonly string[], total: number): string =>
  `The test name '${test}' matches ${total} tests: ${ids.join(", ")}. Give <file>::<name>.`;
export const unknownTest = (test: string, files: readonly string[]): string =>
  files.length === 0
    ? `Unknown test '${test}'. No test is known yet.`
    : `Unknown test '${test}'. Known test files: ${files.join(", ")}.`;
export const nextUnknownTest = (example: string | undefined): string =>
  example === undefined
    ? 'Call run_mutants({ scope: "promises" }) first, so that the tests are known.'
    : `Call flag_test_conflict with one of these tests, for example { test: "${example}" }.`;
export const conflictLogInvalid = (file: string, line: number): string =>
  `${file}, line ${line}, does not parse, so nothing was recorded.`;
export const conflictMutex = (file: string): string =>
  `The mutual-exclusion file ${file} could not be taken, so nothing was recorded.`;
export const NEXT_CONFLICT_FAILED =
  "Stop and tell the user that the conflict could not be recorded.";
