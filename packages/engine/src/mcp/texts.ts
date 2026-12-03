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
