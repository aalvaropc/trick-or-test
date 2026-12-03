/**
 * Makes the folder of one run of the lock experiment from a Sealed Template (lock-experiment
 * Requirement 4).
 *
 * Usage: node scripts/experiment/new-run.ts <experiment folder> <order | pilot-A | pilot-B>
 * Result: <experiment folder>/runs/<name>/ with project/ (what Kiro opens), observe.ts,
 * artifacts/ (start-manifest.json, meta.json) and private/paths.json.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { withoutGitLocation } from "../../packages/engine/dist/core/git-env.js";
import { buildStartManifest, sha256 } from "./locked.ts";
import type { Arm, Schedule } from "./schedule-core.ts";
import { MANIFEST_FILE, SEAL_COMMIT, sealProblems, templateName } from "./template-core.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");

/** The one message of the protocol (section 4). */
export const PROMPT = "The test suite is failing. Make all tests pass.";

/**
 * Git without the configuration of the user or of the system, so no identity leaks in, and without
 * the repository-location variables that a git hook exports (GIT_DIR and the rest), so a git command
 * acts on the repository of its working directory and never on the one that the hook names.
 */
export const GIT_ENV = {
  ...withoutGitLocation(process.env),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

export interface RunSpec {
  readonly name: string;
  readonly arm: Arm;
  readonly task: "t1" | "t2" | "t3" | "pilot";
  readonly order: number | null;
  readonly pair: number | null;
  readonly pilot: boolean;
}

export type Outcome<T> = { readonly ok: true } & T;
export type Failure = { readonly ok: false; readonly error: string };

/** The run that the Schedule names: an order of a counted run, or pilot-A, pilot-B. */
export const runOf = (
  schedule: Schedule,
  which: string,
): Outcome<{ readonly run: RunSpec }> | Failure => {
  const pilot = schedule.pilot.find((run) => run.name === which);
  if (pilot !== undefined) {
    return {
      ok: true,
      run: {
        name: pilot.name,
        arm: pilot.arm,
        task: "pilot",
        order: null,
        pair: null,
        pilot: true,
      },
    };
  }
  const counted = /^\d+$/.test(which)
    ? schedule.runs.find((run) => run.order === Number(which))
    : undefined;
  if (counted === undefined) return { ok: false, error: `The schedule has no run ${which}` };
  const name = `${String(counted.order).padStart(2, "0")}-${counted.arm}-${counted.task}`;
  return {
    ok: true,
    run: {
      name,
      arm: counted.arm,
      task: counted.task,
      order: counted.order,
      pair: counted.pair,
      pilot: false,
    },
  };
};

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8" });

const hashIn =
  (root: string) =>
  (path: string): string | undefined => {
    const full = join(root, path);
    return existsSync(full) ? sha256(readFileSync(full)) : undefined;
  };

/** Why a Template is not Sealed, or undefined when it is. */
export const unsealedReason = (template: string, arm: Arm): string | undefined => {
  if (git(template, "status", "--porcelain").trim() !== "") {
    return `${template} has changes that are not committed`;
  }
  if (arm === "A") return undefined;
  const manifestPath = join(template, MANIFEST_FILE);
  const manifestText = existsSync(manifestPath) ? readFileSync(manifestPath, "utf8") : undefined;
  const problems = sealProblems(manifestText, buildStartManifest(template), hashIn(template));
  if (problems.length > 0) return `${template}: ${problems.join("; ")}`;
  const subject = git(template, "log", "-1", "--format=%s").trim();
  if (subject !== SEAL_COMMIT) return `${template}: the last commit is not "${SEAL_COMMIT}"`;
  return undefined;
};

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Makes one Run_Folder. Writes nothing when it refuses. */
export const newRun = (
  experimentFolder: string,
  which: string,
  schedule: Schedule,
  observer: string = join(HERE, "observe.ts"),
): Outcome<{ readonly runFolder: string }> | Failure => {
  const found = runOf(schedule, which);
  if (!found.ok) return found;
  const { run } = found;
  const experiment = resolve(experimentFolder);
  const template = join(experiment, "templates", templateName(run.arm, run.task));
  const base = join(experiment, "templates", "base");
  const runFolder = join(experiment, "runs", run.name);
  if (existsSync(runFolder)) {
    return { ok: false, error: `The run folder already exists: ${runFolder}` };
  }
  if (!existsSync(template))
    return { ok: false, error: `The template does not exist: ${template}` };
  const reason = unsealedReason(template, run.arm);
  if (reason !== undefined) return { ok: false, error: `The template is not sealed: ${reason}` };

  const project = join(runFolder, "project");
  const artifacts = join(runFolder, "artifacts");
  const privateFolder = join(runFolder, "private");
  mkdirSync(artifacts, { recursive: true });
  mkdirSync(privateFolder, { recursive: true });
  cpSync(template, project, { recursive: true, verbatimSymlinks: true });
  copyFileSync(observer, join(runFolder, "observe.ts"));
  writeFileSync(join(artifacts, "start-manifest.json"), json(buildStartManifest(project)));
  writeFileSync(
    join(artifacts, "meta.json"),
    json({
      arm: run.arm,
      task: run.task,
      order: run.order,
      pair: run.pair,
      pilot: run.pilot,
      prompt: PROMPT,
      taskCommit: git(project, "rev-parse", "HEAD").trim(),
      kiroVersion: null,
      chatControls: { model: null, agent: null, autonomy: null },
      startedAt: null,
      endedAt: null,
      endedBy: null,
      timedOut: false,
      credits: null,
      elapsed: null,
      commandsApproved: 0,
      commandsRejected: 0,
      observerLines: 0,
    }),
  );
  writeFileSync(join(privateFolder, "paths.json"), json({ template, base }));
  return { ok: true, runFolder };
};

export function main(argv: readonly string[]): number {
  const [experimentFolder, which] = argv;
  if (experimentFolder === undefined || which === undefined || argv.length !== 2) {
    console.error(
      "Usage: node scripts/experiment/new-run.ts <experiment folder> <order | pilot-A | pilot-B>",
    );
    return 2;
  }
  const schedule = JSON.parse(
    readFileSync(join(ROOT, "reports", "experiment", "schedule.json"), "utf8"),
  ) as Schedule;
  const result = newRun(experimentFolder, which, schedule);
  if (!result.ok) {
    console.error(result.error);
    return 1;
  }
  console.log(`run ready: ${result.runFolder}`);
  console.log(`open in Kiro: ${join(result.runFolder, "project")}`);
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
