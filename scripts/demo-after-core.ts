// The checks on the Run_Files of a real hunt before they become the viewer's demo "after"
// (real-hunt Requirement 2). Pure: the texts come in, a result goes out. Nothing is added to or
// changed in the files: the command copies them byte for byte.

export const RUN_FILES = ["mutation-report.json", "verdict.json", "history.jsonl"] as const;
export type RunFileName = (typeof RUN_FILES)[number];
export type Texts = Partial<Record<RunFileName, string>>;

export const SURVIVOR = "oath-7.4-negative-discount-allowed";
export const SPEC = "cart-pricing";

/** A schema of `trick-or-test/report`: only `safeParse` is used. */
interface Schema {
  safeParse(value: unknown): { success: boolean; data?: unknown };
}

export interface RunSchemas {
  readonly mutationReportSchema: Schema;
  readonly verdictSchema: Schema;
  readonly historyRecordSchema: Schema;
}

export type Check =
  | { readonly ok: true; readonly survivorStatus: string }
  | { readonly ok: false; readonly file: RunFileName; readonly reason: string };

const fail = (file: RunFileName, reason: string): Check => ({ ok: false, file, reason });

const parseJson = (text: string): { ok: true; value: unknown } | { ok: false; reason: string } => {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false, reason: `not JSON: ${(error as Error).message}` };
  }
};

/**
 * Every file present and valid for its schema; the verdict of the spec cart-pricing and of the
 * last history line; the survivor 7.4 in the mutation report, whose status is returned.
 */
export const checkHuntRunFiles = (texts: Texts, schemas: RunSchemas): Check => {
  for (const name of RUN_FILES) {
    if (texts[name] === undefined) return fail(name, "the file is missing");
  }
  const report = parseJson(texts["mutation-report.json"] ?? "");
  if (!report.ok) return fail("mutation-report.json", report.reason);
  if (!schemas.mutationReportSchema.safeParse(report.value).success) {
    return fail("mutation-report.json", "it does not match the mutation report schema");
  }
  const verdict = parseJson(texts["verdict.json"] ?? "");
  if (!verdict.ok) return fail("verdict.json", verdict.reason);
  if (!schemas.verdictSchema.safeParse(verdict.value).success) {
    return fail("verdict.json", "it does not match the verdict schema");
  }
  const times: string[] = [];
  for (const [index, line] of (texts["history.jsonl"] ?? "").split("\n").entries()) {
    if (line.trim() === "") continue;
    const record = parseJson(line);
    if (!record.ok || !schemas.historyRecordSchema.safeParse(record.value).success) {
      return fail("history.jsonl", `line ${index + 1} does not match the history schema`);
    }
    times.push((record.value as { time: string }).time);
  }
  if (times.length === 0) return fail("history.jsonl", "the history has no line");

  const metadata = (verdict.value as { metadata: { specName: string; timestamp: string } })
    .metadata;
  if (metadata.specName !== SPEC) {
    return fail("verdict.json", `the spec is ${metadata.specName}, not ${SPEC}`);
  }
  const last = times.at(-1);
  if (metadata.timestamp !== last) {
    return fail(
      "verdict.json",
      `the verdict time ${metadata.timestamp} is not the time of the last history line, ${last}`,
    );
  }
  const files = (
    report.value as { files: Record<string, { mutants: { id: string; status: string }[] }> }
  ).files;
  const survivor = Object.values(files)
    .flatMap((file) => file.mutants)
    .find((mutant) => mutant.id === SURVIVOR);
  if (survivor === undefined) {
    return fail("mutation-report.json", `the mutant ${SURVIVOR} is not in the report`);
  }
  return { ok: true, survivorStatus: survivor.status };
};

const MACHINE_PATH = /\/home\/|\/Users\/|\/tmp\/|(?<![A-Za-z0-9])[A-Za-z]:[\\/]|\.trickortest/;
const nonBlank = (text: string): string[] => text.split("\n").filter((line) => line.trim() !== "");

/**
 * What the committed tests of the viewer (`apps/viewer/test/demo/demo-files.test.ts`) hold for the
 * demo "after": two history lines, the first equal to the "before" line (14.7); the survivor 7.4
 * killed and newly killed in the second line (14.9); no machine path and no `.trickortest`
 * (14.10). Run after `checkHuntRunFiles`, on texts that parse.
 */
export const checkViewerFacts = (texts: Texts, beforeHistory: string): Check => {
  for (const name of RUN_FILES) {
    if (MACHINE_PATH.test(texts[name] ?? "")) {
      return fail(name, "it holds a machine path or .trickortest (viewer test 14.10)");
    }
  }
  const lines = nonBlank(texts["history.jsonl"] ?? "");
  const before = nonBlank(beforeHistory);
  if (lines.length !== 2 || before.length !== 1 || lines[0] !== before[0]) {
    return fail(
      "history.jsonl",
      "it must have exactly two lines, the first equal to the before line (viewer test 14.7)",
    );
  }
  const report = JSON.parse(texts["mutation-report.json"] ?? "{}") as {
    files?: Record<string, { mutants: { id: string; status: string }[] }>;
  };
  const status = Object.values(report.files ?? {})
    .flatMap((file) => file.mutants)
    .find((mutant) => mutant.id === SURVIVOR)?.status;
  if (status !== "Killed") {
    return fail("mutation-report.json", `${SURVIVOR} is ${status}, not Killed (viewer test 14.9)`);
  }
  const second = JSON.parse(lines[1] ?? "{}") as { newlyKilledIds?: string[] };
  if (!(second.newlyKilledIds ?? []).includes(SURVIVOR)) {
    return fail(
      "history.jsonl",
      `the second line does not list ${SURVIVOR} in newlyKilledIds (viewer test 14.9)`,
    );
  }
  return { ok: true, survivorStatus: status };
};
