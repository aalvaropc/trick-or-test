/**
 * Puts the Run_Files of a real hunt in the place of the viewer's demo "after", after checking
 * them (real-hunt Requirement 2). The files are copied byte for byte: nothing is added or changed,
 * so the viewer shows only what the run wrote.
 *
 * Usage: node scripts/demo-after.ts <folder> [--to <folder>] [--dry-run]
 *   <folder>   the folder that holds mutation-report.json, verdict.json and history.jsonl
 *   --to       where to copy them (default: apps/viewer/public/demo/after)
 *   --dry-run  run every check and write nothing
 * Needs the built engine: npm run build -w trick-or-test.
 */
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { historyRecordSchema, mutationReportSchema, verdictSchema } from "trick-or-test/report";
import {
  checkAgreementFacts,
  checkHuntRunFiles,
  checkViewerFacts,
  RUN_FILES,
  SURVIVOR,
  type Texts,
} from "./demo-after-core.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DEMO_AFTER = join("apps", "viewer", "public", "demo", "after");
const DEMO_BEFORE_HISTORY = join("apps", "viewer", "public", "demo", "before", "history.jsonl");
const DEMO_BEFORE_VERDICT = join("apps", "viewer", "public", "demo", "before", "verdict.json");
const USAGE = "Usage: node scripts/demo-after.ts <folder> [--to <folder>] [--dry-run]";

export function main(argv: readonly string[]): number {
  let from: string | undefined;
  let to = join(ROOT, DEMO_AFTER);
  let dryRun = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--to" && argv[i + 1] !== undefined) {
      to = resolve(argv[i + 1] as string);
      i += 1;
    } else if (!arg.startsWith("--") && from === undefined) from = resolve(arg);
    else {
      console.error(USAGE);
      return 2;
    }
  }
  if (from === undefined) {
    console.error(USAGE);
    return 2;
  }
  const source = from;
  const texts: Texts = {};
  for (const name of RUN_FILES) {
    const file = join(source, name);
    if (existsSync(file)) texts[name] = readFileSync(file, "utf8");
  }
  const check = checkHuntRunFiles(texts, {
    mutationReportSchema,
    verdictSchema,
    historyRecordSchema,
  });
  if (!check.ok) {
    console.error(`${check.file}: ${check.reason}`);
    return 1;
  }
  const viewer = checkViewerFacts(texts, readFileSync(join(ROOT, DEMO_BEFORE_HISTORY), "utf8"));
  if (!viewer.ok) {
    console.error(`${viewer.file}: ${viewer.reason}`);
    console.error(
      "Those viewer tests are committed: keep the current demo after and ask the owner.",
    );
    return 1;
  }
  const agreement = checkAgreementFacts(
    texts,
    readFileSync(join(ROOT, DEMO_BEFORE_VERDICT), "utf8"),
  );
  if (!agreement.ok) {
    console.error(`${agreement.file}: ${agreement.reason}`);
    console.error("That test is committed: keep the current demo after and ask the owner.");
    return 1;
  }
  console.log(`${SURVIVOR}: ${check.survivorStatus}`);
  if (dryRun) {
    console.log("dry run: nothing written");
    return 0;
  }
  for (const name of RUN_FILES) copyFileSync(join(source, name), join(to, name));
  console.log(
    `copied ${RUN_FILES.join(", ")} to ${to === join(ROOT, DEMO_AFTER) ? DEMO_AFTER : to}`,
  );
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
