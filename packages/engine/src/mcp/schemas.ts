// The input schemas of the four Tools and the arguments of the server (mcp-server Requirements 1,
// 4, 5, 11, 12, 13). MCP arguments are untrusted JSON: each is parsed here with zod. No Tool takes
// a cursor, an offset or a path to write to (3.9, 14.1). Pure: no `node:` import.
import { z } from "zod";
import { err, ok, type Result } from "../core/result.js";
import { guidingError, type ToolCall, type ToolResult } from "./response.js";
import {
  formatCall,
  NEXT_FIX_ARGUMENTS,
  SINCE_NEEDS_ALL,
  toolExample,
  unknownArgument,
} from "./texts.js";

/**
 * A git ref from an allow-list of characters: no leading hyphen (never an option of git), and so
 * no white space and no control character.
 */
const SINCE_PATTERN = /^[A-Za-z0-9_./~^@{}+:][A-Za-z0-9_./~^@{}+:-]*$/;

export const runMutantsArgs = z.strictObject({
  spec: z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/)
    .optional()
    .describe("The spec folder name, for example cart-pricing. Default: the server's spec."),
  scope: z
    .enum(["promises", "all"])
    .default("promises")
    .describe("promises: only the spec mutants. all: also the StrykerJS mutants (slower)."),
  since: z
    .string()
    .min(1)
    .max(200)
    .regex(SINCE_PATTERN)
    .optional()
    .describe(
      "A git ref; scope all only: restricts the StrykerJS mutants to lines changed since it.",
    ),
});

export const listSurvivorsArgs = z.strictObject({
  kind: z
    .enum(["promise", "mechanical"])
    .default("promise")
    .describe(
      "promise: surviving spec mutants, by criterion. mechanical: surviving StrykerJS mutants.",
    ),
  limit: z.number().int().min(1).max(25).default(10).describe("The number of rows, from 1 to 25."),
});

export const showMutantArgs = z.strictObject({
  id: z.string().min(1).max(200).describe("A mutant id from run_mutants or list_survivors."),
});

export const flagTestConflictArgs = z.strictObject({
  test: z.string().min(1).max(400).describe("The test: its name, <file>::<name>, or its file."),
  criterion: z
    .string()
    .regex(/^[0-9]+\.[0-9]+$/)
    .describe("The criterion id that the test contradicts, for example 4.3."),
  explanation: z
    .string()
    .min(1)
    .max(300)
    .regex(/^[^\r\n]*$/)
    .describe("One sentence that explains the contradiction."),
});

const SCHEMAS = {
  run_mutants: runMutantsArgs,
  list_survivors: listSurvivorsArgs,
  show_mutant: showMutantArgs,
  flag_test_conflict: flagTestConflictArgs,
} as const;

export type ToolName = keyof typeof SCHEMAS;
export const TOOL_NAMES: readonly ToolName[] = [
  "run_mutants",
  "list_survivors",
  "show_mutant",
  "flag_test_conflict",
];

export type RunMutantsArgs = z.output<typeof runMutantsArgs>;
export type ListSurvivorsArgs = z.output<typeof listSurvivorsArgs>;
export type ShowMutantArgs = z.output<typeof showMutantArgs>;
export type FlagTestConflictArgs = z.output<typeof flagTestConflictArgs>;

export interface ToolArgs {
  readonly run_mutants: RunMutantsArgs;
  readonly list_survivors: ListSurvivorsArgs;
  readonly show_mutant: ShowMutantArgs;
  readonly flag_test_conflict: FlagTestConflictArgs;
}

export const isToolName = (name: string): name is ToolName => Object.hasOwn(SCHEMAS, name);

export const toolArgsSchema = (tool: ToolName): z.ZodType => SCHEMAS[tool];

/** The JSON Schema that `tools/list` advertises: the input side of the same zod schema. */
export const toolInputJsonSchema = (tool: ToolName): Record<string, unknown> =>
  z.toJSONSchema(SCHEMAS[tool], { io: "input" }) as Record<string, unknown>;

const invalid = (tool: ToolName, field: string, message: string, example?: ToolCall) =>
  guidingError("invalid-arguments", message, {
    field,
    example: example ?? toolExample(tool),
    next:
      example === undefined
        ? NEXT_FIX_ARGUMENTS(tool)
        : `Call ${formatCall(example.tool, example.args)}.`,
  });

/**
 * The arguments of a call, parsed with the schema of the Tool, or the Guiding_Error
 * `invalid-arguments` that names the first argument at fault and gives a correct call (4.1).
 */
export const parseToolArgs = <T extends ToolName>(
  tool: T,
  raw: unknown,
): Result<ToolArgs[T], ToolResult> => {
  const parsed = SCHEMAS[tool].safeParse(raw === undefined ? {} : raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.code === "unrecognized_keys") {
      const key = issue.keys[0] ?? "";
      return err(invalid(tool, key, unknownArgument(key)));
    }
    const field =
      issue !== undefined && issue.path.length > 0 ? issue.path.join(".") : "(arguments)";
    const message =
      field === "(arguments)"
        ? `The arguments must be one JSON object: ${issue?.message ?? "invalid"}.`
        : `Invalid ${field}: ${issue?.message ?? "invalid"}.`;
    return err(invalid(tool, field, message));
  }
  const value = parsed.data as ToolArgs[T];
  if (tool === "run_mutants") {
    const args = value as RunMutantsArgs;
    if (args.since !== undefined && args.scope === "promises") {
      return err(
        invalid(tool, "since", SINCE_NEEDS_ALL, {
          tool: "run_mutants",
          args: { scope: "all", since: args.since },
        }),
      );
    }
  }
  return ok(value);
};

/** The one argument of the Audit_Child: what to audit. */
export const auditRequestSchema = z.strictObject({
  project: z.string().min(1),
  spec: z.string().min(1),
  scope: z.enum(["spec-only", "full"]),
  since: z.string().min(1).optional(),
});
export type AuditRequest = z.output<typeof auditRequestSchema>;

const failureSchema = z.strictObject({ file: z.string(), name: z.string(), message: z.string() });
const engineErrorSchema = z.strictObject({
  message: z.string(),
  file: z.string().optional(),
  field: z.string().optional(),
});

/** The one line of JSON that the Audit_Child prints. */
export const auditLineSchema = z.union([
  z.strictObject({ schemaVersion: z.literal(1), ok: z.literal(true) }),
  z.strictObject({
    schemaVersion: z.literal(1),
    ok: z.literal(false),
    kind: z.literal("baseline-failed"),
    failures: z.array(failureSchema),
  }),
  z.strictObject({
    schemaVersion: z.literal(1),
    ok: z.literal(false),
    kind: z.literal("engine-failed"),
    errors: z.array(engineErrorSchema),
  }),
]);
export type AuditLine = z.output<typeof auditLineSchema>;

/** `.trickortest/mcp/baseline-failure.json`: the failing tests of the last Baseline_Run (8.3). */
export const baselineFailureRecordSchema = z.strictObject({
  schemaVersion: z.literal(1),
  spec: z.string(),
  tests: z.array(z.string()),
});
export type BaselineFailureRecord = z.output<typeof baselineFailureRecordSchema>;

/** One line of `.trickortest/mcp/conflicts.jsonl` (13.5). */
export const conflictLineSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[0-9a-f]{16}$/),
  time: z.iso.datetime(),
  spec: z.string(),
  test: z.string(),
  criterion: z.string(),
  criterionText: z.string(),
  explanation: z.string(),
  locked: z.boolean(),
});
export type ConflictLine = z.output<typeof conflictLineSchema>;

export interface ServerArgs {
  readonly project?: string;
  readonly spec?: string;
}

/** `--project <path>` and `--spec <name>`; anything else is an error that names it (1.3, 1.6). */
export const parseServerArgs = (argv: readonly string[]): Result<ServerArgs, string> => {
  const out: { project?: string; spec?: string } = {};
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i] as string;
    if (name !== "--project" && name !== "--spec") {
      return err(`trickortest: unknown argument ${name}`);
    }
    const value = argv[i + 1];
    if (value === undefined || value === "" || value.startsWith("--")) {
      return err(`trickortest: the argument ${name} needs a value`);
    }
    if (name === "--project") out.project = value;
    else out.spec = value;
  }
  return ok(out);
};
