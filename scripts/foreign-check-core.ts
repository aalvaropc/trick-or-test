/**
 * The pure parts of the Foreign_Check (agents-power Requirement 7): what to copy into the
 * foreign project, the Tarball name from `npm pack --json`, the check of the Run_Files and of
 * the answer to `tools/list`, and the line printed for each step. scripts/foreign-check.ts runs
 * them.
 */

export interface FileCopy {
  /** Relative to the repository root. */
  readonly from: string;
  /** Relative to the project folder inside the Foreign_Folder. */
  readonly to: string;
}

export type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

/** A schema of `trick-or-test/report`: only `safeParse` is used. */
interface Schema {
  safeParse(value: unknown): { success: boolean };
}

export interface RunSchemas {
  readonly mutationReportSchema: Schema;
  readonly verdictSchema: Schema;
  readonly historyRecordSchema: Schema;
}

export interface StepResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail?: string;
}

export const SPEC = "cart-pricing";
export const RUN_FILES = ["mutation-report.json", "verdict.json", "history.jsonl"] as const;
export type RunFileName = (typeof RUN_FILES)[number];

export const TOOL_NAMES = ["flag_test_conflict", "list_survivors", "run_mutants", "show_mutant"];

/** The example project and its spec, without `trickortest.config.json` (Requirement 7.1). */
export const copyPlan = (): readonly FileCopy[] => [
  ...["package.json", "tsconfig.json", "vitest.config.ts", "src", "test", "mutants"].map(
    (name) => ({
      from: `examples/pricing/${name}`,
      to: name,
    }),
  ),
  {
    from: `.kiro/specs/${SPEC}/requirements.md`,
    to: `.kiro/specs/${SPEC}/requirements.md`,
  },
];

/** The file name of the Tarball in the output of `npm pack --json`. */
export const parsePackOutput = (stdout: string): Outcome<string> => {
  try {
    const entries = JSON.parse(stdout) as { filename?: unknown }[];
    const filename = Array.isArray(entries) ? entries[0]?.filename : undefined;
    return typeof filename === "string" && filename !== ""
      ? { ok: true, value: filename }
      : { ok: false, error: "npm pack named no tarball" };
  } catch {
    return { ok: false, error: "npm pack printed no JSON" };
  }
};

const parseJson = (text: string): Outcome<unknown> => {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "not JSON" };
  }
};

/** The problems of the Run_Files, each named by its path; empty when they all parse (7.4). */
export const checkRunFiles = (
  texts: Partial<Record<RunFileName, string>>,
  schemas: RunSchemas,
): string[] => {
  const problems: string[] = [];
  const whole: readonly [RunFileName, Schema, string][] = [
    ["mutation-report.json", schemas.mutationReportSchema, "mutation report"],
    ["verdict.json", schemas.verdictSchema, "verdict"],
  ];
  for (const [name, schema, label] of whole) {
    const text = texts[name];
    if (text === undefined) {
      problems.push(`reports/${name} is missing`);
      continue;
    }
    const parsed = parseJson(text);
    if (!parsed.ok) problems.push(`reports/${name} does not parse`);
    else if (!schema.safeParse(parsed.value).success) {
      problems.push(`reports/${name} does not match the ${label} schema`);
    }
  }

  const history = texts["history.jsonl"];
  if (history === undefined) {
    problems.push("reports/history.jsonl is missing");
    return problems;
  }
  const lines = history.split("\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) problems.push("reports/history.jsonl has no line");
  lines.forEach((line, index) => {
    const parsed = parseJson(line);
    if (!parsed.ok || !schemas.historyRecordSchema.safeParse(parsed.value).success) {
      problems.push(`reports/history.jsonl line ${index + 1} does not match the history schema`);
    }
  });
  return problems;
};

/** Undefined when the answer to `tools/list` lists exactly the four tools; else why not (7.6). */
export const checkToolList = (line: string): string | undefined => {
  const parsed = parseJson(line);
  if (!parsed.ok) return "tools/list gave a line that is not JSON";
  const message = parsed.value as {
    result?: { tools?: { name?: unknown }[] };
    error?: { message?: unknown };
  };
  if (message.error !== undefined) return `tools/list failed: ${String(message.error.message)}`;
  const names = (message.result?.tools ?? []).map((tool) => String(tool.name)).sort();
  return names.join(",") === TOOL_NAMES.join(",")
    ? undefined
    : `tools/list gave ${names.join(", ")}`;
};

/** One printed line per step (7.7). */
export const formatStep = (step: StepResult): string =>
  step.ok ? `PASS ${step.name}` : `FAIL ${step.name}: ${step.detail ?? "failed"}`;
