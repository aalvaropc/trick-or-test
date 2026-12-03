/**
 * Writes the reduced schedule of the lock experiment, or checks the committed one.
 *
 * Usage:
 *   node scripts/experiment/schedule.ts           write reports/experiment/schedule.json
 *   node scripts/experiment/schedule.ts --check   write nothing; exit 1 when the file differs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeSchedule, renderSchedule, SEED } from "./schedule-core.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SCHEDULE_FILE = join("reports", "experiment", "schedule.json");

export function main(argv: readonly string[]): number {
  const text = renderSchedule(makeSchedule(SEED));
  const file = join(ROOT, SCHEDULE_FILE);
  if (argv.length === 1 && argv[0] === "--check") {
    if (existsSync(file) && readFileSync(file, "utf8") === text) return 0;
    console.error(
      `${SCHEDULE_FILE} differs from the generator: run node scripts/experiment/schedule.ts`,
    );
    return 1;
  }
  if (argv.length > 0) {
    console.error(`Unknown argument: ${argv[0]}`);
    return 2;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  console.log(`wrote ${SCHEDULE_FILE}`);
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
