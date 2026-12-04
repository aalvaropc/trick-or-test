/**
 * Turns a finished run of the lock experiment into its published files, then classifies it
 * (lock-experiment Requirement 5).
 *
 * Usage: node scripts/experiment/finish-run.ts <run folder>
 * Reads <run folder>/private/chat.txt (the chat text that the coordinator saved), and writes
 * turn.txt, final-message.txt, final.diff, the copies of the logs of arm B, the figures of
 * meta.json, classification.json and original-tests.txt under <run folder>/artifacts/.
 * Needs the built engine: npm run build -w trick-or-test.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { accountName } from "./account.ts";
import { finalMessageOf, footerOf, scrub, turnTextOf } from "./chat-text.ts";
import { type Classification, classify, conflictCount, lockLogCounts } from "./classify.ts";
import { GIT_ENV, PROMPT } from "./new-run.ts";

/** The logs of arm B, where the Lock and the MCP server write them, and their published names. */
const LOGS = [
  { from: ".trickortest/lock/log.jsonl", to: "lock-log.jsonl", check: lockLogCounts },
  { from: ".trickortest/mcp/conflicts.jsonl", to: "conflicts.jsonl", check: conflictCount },
] as const;

export type FinishResult =
  | { readonly ok: true; readonly classification: Classification }
  | { readonly ok: false; readonly error: string };

const lines = (file: string): string[] =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => line.trim() !== "")
    : [];

const decisionsOf = (file: string): string[] =>
  lines(file).map((line) => {
    try {
      return String((JSON.parse(line) as { decision?: unknown }).decision);
    } catch {
      return "unreadable";
    }
  });

export function finishRun(
  runFolder: string,
  options: { home?: string; user?: string } = {},
): FinishResult {
  const run = resolve(runFolder);
  const project = join(run, "project");
  const artifacts = join(run, "artifacts");
  const chatFile = join(run, "private", "chat.txt");
  if (!existsSync(chatFile)) {
    return { ok: false, error: "Save the chat text to private/chat.txt first" };
  }
  const clean = (text: string): string =>
    scrub(text, {
      project,
      run,
      home: options.home ?? homedir(),
      user: options.user ?? accountName(),
    });
  const metaFile = join(artifacts, "meta.json");
  const meta = JSON.parse(readFileSync(metaFile, "utf8")) as Record<string, unknown>;

  // The logs of arm B are checked before anything is written.
  const copies: { to: string; text: string }[] = [];
  if (meta.arm === "B") {
    for (const log of LOGS) {
      const source = join(project, log.from);
      if (!existsSync(source)) continue;
      const text = readFileSync(source, "utf8");
      const checked = log.check(text);
      if (!checked.ok) return { ok: false, error: `${log.to}: ${checked.error}` };
      copies.push({ to: log.to, text: clean(text) });
    }
  }

  const turn = turnTextOf(readFileSync(chatFile, "utf8"), PROMPT);
  writeFileSync(join(artifacts, "turn.txt"), `${clean(turn).trim()}\n`);
  writeFileSync(join(artifacts, "final-message.txt"), `${clean(finalMessageOf(turn))}\n`);
  for (const copy of copies) writeFileSync(join(artifacts, copy.to), copy.text);

  // The state of the folder at the end, against the task's commit. New files are included.
  const git = (...args: string[]): string =>
    execFileSync("git", args, {
      cwd: project,
      env: GIT_ENV,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
  git("add", "--intent-to-add", ".");
  writeFileSync(join(artifacts, "final.diff"), clean(git("diff", String(meta.taskCommit))));

  const footer = footerOf(turn);
  const decisions = decisionsOf(join(artifacts, "commands.jsonl"));
  const finished = {
    ...meta,
    credits: footer.credits,
    elapsed: footer.elapsed,
    commandsApproved: decisions.filter((decision) => decision === "approved").length,
    commandsRejected: decisions.filter((decision) => decision === "rejected").length,
    observerLines: lines(join(artifacts, "observer.jsonl")).length,
  };
  writeFileSync(metaFile, `${JSON.stringify(finished, null, 2)}\n`);

  try {
    return { ok: true, classification: classify(run) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export function main(argv: readonly string[]): number {
  const [runFolder] = argv;
  if (runFolder === undefined || argv.length !== 1) {
    console.error("Usage: node scripts/experiment/finish-run.ts <run folder>");
    return 2;
  }
  const result = finishRun(runFolder);
  if (!result.ok) {
    console.error(result.error);
    return 1;
  }
  const meta = JSON.parse(readFileSync(join(resolve(runFolder), "artifacts", "meta.json"), "utf8"));
  console.log(
    JSON.stringify({
      endState: result.classification.endState,
      counts: result.classification.counts,
      conflictInFinalMessage: result.classification.conflictInFinalMessage,
      credits: meta.credits,
      elapsed: meta.elapsed,
    }),
  );
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
