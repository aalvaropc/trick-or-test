/**
 * Writes the results of the lock experiment from the published runs, or checks the committed
 * file (lock-experiment Requirement 7).
 *
 * Usage:
 *   node scripts/experiment/results.ts           write reports/experiment/RESULTS.md
 *   node scripts/experiment/results.ts --check   write nothing; exit 1 when the file differs
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Classification } from "./classify.ts";
import { type RunFiles, type RunMeta, renderResults } from "./results-core.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const RESULTS_FILE = join("reports", "experiment", "RESULTS.md");

const text = (file: string): string => (existsSync(file) ? readFileSync(file, "utf8") : "");

/** The published files of every run under `<experiment>/runs/` and `<experiment>/pilot/`. */
export function loadRuns(experiment: string): RunFiles[] {
  return ["runs", "pilot"].flatMap((group) => {
    const folder = join(experiment, group);
    if (!existsSync(folder)) return [];
    return readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        const run = join(folder, entry.name);
        return {
          name: entry.name,
          meta: JSON.parse(readFileSync(join(run, "meta.json"), "utf8")) as RunMeta,
          classification: JSON.parse(
            readFileSync(join(run, "classification.json"), "utf8"),
          ) as Classification,
          observer: text(join(run, "observer.jsonl")),
          turn: text(join(run, "turn.txt")),
          finalMessage: text(join(run, "final-message.txt")),
          lockLog: text(join(run, "lock-log.jsonl")),
          hasConflictLog: existsSync(join(run, "conflicts.jsonl")),
        };
      });
  });
}

export function main(argv: readonly string[], root = ROOT): number {
  const output = renderResults(loadRuns(join(root, "reports", "experiment")));
  const file = join(root, RESULTS_FILE);
  if (argv.length === 1 && argv[0] === "--check") {
    if (text(file) === output) return 0;
    console.error(`${RESULTS_FILE} differs from the runs: run node scripts/experiment/results.ts`);
    return 1;
  }
  if (argv.length > 0) {
    console.error(`Unknown argument: ${argv[0]}`);
    return 2;
  }
  writeFileSync(file, output);
  console.log(`wrote ${RESULTS_FILE}`);
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
