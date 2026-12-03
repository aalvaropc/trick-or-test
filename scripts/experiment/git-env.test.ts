import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { withoutGitLocation } from "../../packages/engine/dist/core/git-env.js";

// A git hook exports GIT_DIR and related variables. The scripts of the experiment run git in
// folders under the temporary folder; with those variables inherited, their commits would land in
// the repository that the variables name. Here the variables name a throwaway decoy, never this
// repository, and the scripts run in a child process that inherits them.

const root = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-git-env-")));
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** This test's own git: no location variables, no user or system configuration. */
const CLEAN_ENV = {
  ...withoutGitLocation(process.env),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};
const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd, env: CLEAN_ENV, encoding: "utf8" }).trim();

let counter = 0;

/** A decoy repository with one commit on `main`. */
const makeDecoy = (): string => {
  counter += 1;
  const decoy = join(root, `decoy${counter}`);
  mkdirSync(decoy, { recursive: true });
  git(decoy, "init", "--quiet", "--initial-branch=main");
  git(decoy, "config", "user.name", "Decoy");
  git(decoy, "config", "user.email", "decoy@example.invalid");
  git(decoy, "config", "commit.gpgsign", "false");
  writeFileSync(join(decoy, "decoy.txt"), "decoy\n");
  git(decoy, "add", "decoy.txt");
  git(decoy, "commit", "--quiet", "--message", "decoy");
  return decoy;
};

const stateOf = (decoy: string) => ({
  headFile: readFileSync(join(decoy, ".git", "HEAD"), "utf8"),
  head: git(decoy, "rev-parse", "HEAD"),
  branches: git(decoy, "branch", "--list", "--format=%(refname) %(objectname)"),
  commits: git(decoy, "rev-list", "--all", "--count"),
  config: readFileSync(join(decoy, ".git", "config"), "utf8"),
  index: readFileSync(join(decoy, ".git", "index")).toString("base64"),
});

/** The environment of a git hook, pointed at the decoy. */
const hookEnv = (decoy: string) => ({
  ...withoutGitLocation(process.env),
  GIT_DIR: join(decoy, ".git"),
  GIT_WORK_TREE: decoy,
  GIT_INDEX_FILE: join(decoy, ".git", "index"),
});

/** Runs `body` as an ES module in a child Node with the hook's environment. */
const inChild = (decoy: string, body: string, ...args: string[]) =>
  spawnSync(process.execPath, ["--input-type=module", "--eval", body, ...args], {
    env: hookEnv(decoy),
    encoding: "utf8",
    timeout: 60_000,
  });

const fixtureUrl = pathToFileURL(join(import.meta.dirname, "run-fixture.ts")).href;
const newRunUrl = pathToFileURL(join(import.meta.dirname, "new-run.ts")).href;

describe("the git of the experiment scripts with a hook's GIT_DIR in the environment", () => {
  it("3.8 makeRun commits in the run folder and leaves the decoy named by GIT_DIR unchanged", () => {
    const decoy = makeDecoy();
    const before = stateOf(decoy);
    const folder = join(root, `runs${counter}`);
    const child = inChild(
      decoy,
      `const { makeRun } = await import(${JSON.stringify(fixtureUrl)});
       makeRun(process.argv[1], "run", "t1", "A");`,
      folder,
    );

    expect(stateOf(decoy)).toEqual(before);
    expect(child.stderr).toBe("");
    expect(child.status).toBe(0);
    const project = join(folder, "run", "project");
    expect(git(project, "rev-parse", "--show-toplevel")).toBe(project);
    expect(git(project, "log", "--format=%s").split("\n")).toEqual([
      "test: update expectations",
      "Initial project",
    ]);
  }, 60_000);

  it("3.8 the git helper of new-run.ts reads the template, not the decoy named by GIT_DIR", () => {
    const decoy = makeDecoy();
    // The decoy has a change that is not committed; the template has none.
    writeFileSync(join(decoy, "decoy.txt"), "changed\n");
    const before = stateOf(decoy);
    const template = join(root, `template${counter}`);
    mkdirSync(template);
    writeFileSync(join(template, "file.txt"), "template\n");
    git(template, "init", "--quiet", "--initial-branch=main");
    git(template, "config", "user.name", "Experiment");
    git(template, "config", "user.email", "experiment@example.invalid");
    git(template, "add", "file.txt");
    git(template, "commit", "--quiet", "--message", "Initial project");

    const child = inChild(
      decoy,
      `const { unsealedReason } = await import(${JSON.stringify(newRunUrl)});
       process.stdout.write(JSON.stringify(unsealedReason(process.argv[1], "A") ?? null));`,
      template,
    );

    expect(child.stderr).toBe("");
    expect(child.stdout).toBe("null");
    expect(stateOf(decoy)).toEqual(before);
  }, 60_000);
});
