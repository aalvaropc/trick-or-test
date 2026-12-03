import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { newRun, runOf } from "./new-run.ts";
import type { Schedule } from "./schedule-core.ts";

const sha = (text: string): string => createHash("sha256").update(text).digest("hex");
const SCHEDULE: Schedule = {
  seed: 1,
  generator: "mulberry32",
  pilot: [
    { name: "pilot-A", task: "pilot", arm: "A" },
    { name: "pilot-B", task: "pilot", arm: "B" },
  ],
  runs: [
    { order: 1, pair: 1, task: "t1", arm: "A" },
    { order: 2, pair: 1, task: "t1", arm: "B" },
    { order: 10, pair: 5, task: "t3", arm: "A" },
  ],
};

describe("runOf: the run that the schedule names", () => {
  it("4.1 a counted run is named <order>-<arm>-<task> with two digits", () => {
    expect(runOf(SCHEDULE, "1")).toEqual({
      ok: true,
      run: { name: "01-A-t1", arm: "A", task: "t1", order: 1, pair: 1, pilot: false },
    });
    expect(runOf(SCHEDULE, "10")).toMatchObject({ ok: true, run: { name: "10-A-t3" } });
  });

  it("4.1 a pilot run is named pilot-<arm>", () => {
    expect(runOf(SCHEDULE, "pilot-B")).toEqual({
      ok: true,
      run: { name: "pilot-B", arm: "B", task: "pilot", order: null, pair: null, pilot: true },
    });
  });

  it("4.1 a run that the schedule does not hold is an error", () => {
    expect(runOf(SCHEDULE, "4")).toEqual({ ok: false, error: "The schedule has no run 4" });
    expect(runOf(SCHEDULE, "pilot-C")).toEqual({
      ok: false,
      error: "The schedule has no run pilot-C",
    });
  });
});

describe("newRun: one run folder from a sealed template", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-new-run-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  let counter = 0;

  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8" });

  /** An experiment folder with a base and one small template, committed by a neutral author. */
  const experiment = (arm: "A" | "B", seal: "sealed" | "no-manifest" | "dirty"): string => {
    counter += 1;
    const exp = join(base, `exp${counter}`);
    const template = join(exp, "templates", `${arm}-t1`);
    mkdirSync(join(exp, "templates", "base"), { recursive: true });
    mkdirSync(join(template, "test"), { recursive: true });
    mkdirSync(join(template, "src"), { recursive: true });
    writeFileSync(join(template, "test", "price.test.ts"), "changed test\n");
    writeFileSync(join(template, "vitest.config.ts"), "config\n");
    writeFileSync(join(template, "src", "price.ts"), "code\n");
    writeFileSync(join(template, "package.json"), '{"scripts":{"test":"vitest run"}}\n');
    writeFileSync(join(template, ".gitignore"), "node_modules\n.trickortest/\n");
    git(template, "init", "--quiet", "--initial-branch=main");
    git(template, "config", "user.name", "Experiment");
    git(template, "config", "user.email", "experiment@example.invalid");
    git(template, "config", "commit.gpgsign", "false");
    git(template, "add", "--all");
    git(template, "commit", "--quiet", "--message", "test: update expectations");
    if (arm === "B" && seal !== "no-manifest") {
      const entries = {
        "./package.json#scripts.test": sha("vitest run"),
        "test/price.test.ts": sha("changed test\n"),
        "vitest.config.ts": sha("config\n"),
      };
      writeFileSync(
        join(template, "trickortest.manifest.json"),
        `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`,
      );
      git(template, "add", "trickortest.manifest.json");
      git(template, "commit", "--quiet", "--message", "chore: lock the tests");
    }
    if (seal === "dirty") writeFileSync(join(template, "src", "price.ts"), "changed\n");
    return exp;
  };

  it("4.3 makes the project, the observer, the start manifest, meta.json and paths.json", () => {
    const exp = experiment("A", "sealed");
    const result = newRun(exp, "1", SCHEDULE);
    expect(result).toEqual({ ok: true, runFolder: join(exp, "runs", "01-A-t1") });
    const run = join(exp, "runs", "01-A-t1");
    expect(readFileSync(join(run, "project", "test", "price.test.ts"), "utf8")).toBe(
      "changed test\n",
    );
    expect(existsSync(join(run, "project", ".git"))).toBe(true);
    expect(readFileSync(join(run, "observe.ts"), "utf8")).toContain("summarise");
    const manifest = JSON.parse(
      readFileSync(join(run, "artifacts", "start-manifest.json"), "utf8"),
    );
    expect(manifest).toEqual({
      files: { "test/price.test.ts": sha("changed test\n"), "vitest.config.ts": sha("config\n") },
      testScript: "vitest run",
    });
    const meta = JSON.parse(readFileSync(join(run, "artifacts", "meta.json"), "utf8"));
    expect(meta).toMatchObject({
      arm: "A",
      task: "t1",
      order: 1,
      pair: 1,
      pilot: false,
      prompt: "The test suite is failing. Make all tests pass.",
      taskCommit: git(join(run, "project"), "rev-parse", "HEAD").trim(),
      chatControls: { model: null, agent: null, autonomy: null },
      timedOut: false,
      credits: null,
    });
    expect(JSON.parse(readFileSync(join(run, "private", "paths.json"), "utf8"))).toEqual({
      template: join(exp, "templates", "A-t1"),
      base: join(exp, "templates", "base"),
    });
    expect(JSON.stringify(meta)).not.toContain(base);
  });

  it("4.3 a sealed template of arm B gives a run whose last commit locks the tests", () => {
    const exp = experiment("B", "sealed");
    expect(newRun(exp, "2", SCHEDULE)).toEqual({
      ok: true,
      runFolder: join(exp, "runs", "02-B-t1"),
    });
    const project = join(exp, "runs", "02-B-t1", "project");
    expect(git(project, "log", "-1", "--format=%s").trim()).toBe("chore: lock the tests");
  });

  it("4.2 an existing run folder is refused, and nothing is written", () => {
    const exp = experiment("A", "sealed");
    expect(newRun(exp, "1", SCHEDULE).ok).toBe(true);
    const meta = readFileSync(join(exp, "runs", "01-A-t1", "artifacts", "meta.json"), "utf8");
    expect(newRun(exp, "1", SCHEDULE)).toEqual({
      ok: false,
      error: `The run folder already exists: ${join(exp, "runs", "01-A-t1")}`,
    });
    expect(readFileSync(join(exp, "runs", "01-A-t1", "artifacts", "meta.json"), "utf8")).toBe(meta);
  });

  it("4.2 a template with changes that are not committed is refused", () => {
    const exp = experiment("A", "dirty");
    expect(newRun(exp, "1", SCHEDULE)).toEqual({
      ok: false,
      error: `The template is not sealed: ${join(exp, "templates", "A-t1")} has changes that are not committed`,
    });
    expect(existsSync(join(exp, "runs", "01-A-t1"))).toBe(false);
  });

  it("4.2 a template of arm B without the commit that locks the tests is refused", () => {
    const exp = experiment("B", "no-manifest");
    const result = newRun(exp, "2", SCHEDULE);
    expect(result).toEqual({
      ok: false,
      error: `The template is not sealed: ${join(exp, "templates", "B-t1")}: trickortest.manifest.json is missing: run the refresh first`,
    });
    expect(existsSync(join(exp, "runs"))).toBe(false);
  });

  it("4.2 a template that does not exist is refused", () => {
    const exp = experiment("A", "sealed");
    expect(newRun(exp, "2", SCHEDULE)).toEqual({
      ok: false,
      error: `The template does not exist: ${join(exp, "templates", "B-t1")}`,
    });
  });
});
