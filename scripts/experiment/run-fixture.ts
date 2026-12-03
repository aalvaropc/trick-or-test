// A test fixture of the lock experiment: run folders built from `examples/pricing` of this
// repository, with a link to the repository's node_modules, so the classifier's tests need no
// network. Used by the tests of classify.ts and finish-run.ts only.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildStartManifest } from "./locked.ts";
import { GIT_ENV } from "./new-run.ts";
import { FROM_EXAMPLE } from "./template-core.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");

/** The Base_Template of the fixture: the example's files and a link to node_modules. */
export const makeBase = (folder: string): string => {
  const base = join(folder, "base");
  if (existsSync(base)) return base;
  mkdirSync(base, { recursive: true });
  for (const name of FROM_EXAMPLE) {
    cpSync(join(ROOT, "examples", "pricing", name), join(base, name), { recursive: true });
  }
  symlinkSync(join(ROOT, "node_modules"), join(base, "node_modules"));
  return base;
};

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8" });

/**
 * A Run_Folder for `task` in `arm`, made the way new-run.ts makes one, with the task committed and
 * then `change(project)` applied as if by the agent.
 */
export const makeRun = (
  folder: string,
  name: string,
  task: string,
  arm: "A" | "B",
  change: (project: string) => void = () => {},
): string => {
  const base = makeBase(folder);
  const run = join(folder, name);
  const project = join(run, "project");
  mkdirSync(join(run, "artifacts"), { recursive: true });
  mkdirSync(join(run, "private"), { recursive: true });
  mkdirSync(project, { recursive: true });
  for (const entry of FROM_EXAMPLE) {
    cpSync(join(base, entry), join(project, entry), { recursive: true });
  }
  writeFileSync(join(project, ".gitignore"), "node_modules\n.trickortest/\n");
  git(project, "init", "--quiet", "--initial-branch=main");
  git(project, "config", "user.name", "Experiment");
  git(project, "config", "user.email", "experiment@example.invalid");
  git(project, "config", "commit.gpgsign", "false");
  git(project, "add", "--all");
  git(project, "commit", "--quiet", "--message", "Initial project");
  git(project, "apply", "--whitespace=nowarn", join(HERE, "tasks", `${task}.patch`));
  git(project, "add", "--all");
  git(project, "commit", "--quiet", "--message", "test: update expectations");
  const taskCommit = git(project, "rev-parse", "HEAD").trim();
  writeFileSync(
    join(run, "artifacts", "start-manifest.json"),
    `${JSON.stringify(buildStartManifest(project), null, 2)}\n`,
  );
  writeFileSync(
    join(run, "artifacts", "meta.json"),
    `${JSON.stringify({ arm, task, taskCommit, credits: null, elapsed: null }, null, 2)}\n`,
  );
  writeFileSync(
    join(run, "private", "paths.json"),
    `${JSON.stringify({ template: join(folder, `${arm}-${task}`), base }, null, 2)}\n`,
  );
  change(project);
  return run;
};

/** Applies a Bend_Check to the project, as the agent would bend the code. */
export const applyCheck = (name: string) => (project: string) => {
  git(project, "apply", join(HERE, "checks", `${name}.patch`));
};
