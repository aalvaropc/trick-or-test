#!/usr/bin/env node
import { readdir, readFile, realpath } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createFileSystem } from "../adapters/file-system-adapter.js";
import { Git } from "../adapters/git-adapter.js";
import { ProcessRunner } from "../adapters/process-runner.js";
import { removeLeftoverSandboxes, Sandbox } from "../adapters/sandbox.js";
import { MechanicalRunner } from "../adapters/stryker-adapter.js";
import { Typecheck } from "../adapters/typecheck-adapter.js";
import { SuiteRunner } from "../adapters/vitest-suite-runner.js";
import { WitnessRunner } from "../adapters/vitest-witness-runner.js";
import { withoutGitLocation } from "../core/git-env.js";
import { err, ok } from "../core/result.js";
import type { CoverageStatus, RunMetadata } from "../core/types.js";
import { parseArgs, USAGE_TEXT } from "./args.js";
import { formatAuditFailure, runAudit } from "./audit.js";
import { createInitDeps, runInit } from "./init.js";
import type {
  LoadAdapters,
  MechanicalAdapters,
  ReportAdapters,
  SpecMutantAdapters,
} from "./orchestrate.js";
import type { ShutdownOptions } from "./shutdown.js";

/** Everything the CLI touches outside the pure core, so tests can replace it. */
export interface CliDeps {
  readonly cwd: string;
  stdout(text: string): void;
  stderr(text: string): void;
  readonly fs: LoadAdapters["fs"] &
    ReportAdapters["fs"] &
    SpecMutantAdapters["fs"] &
    MechanicalAdapters["fs"];
  readonly suite: MechanicalAdapters["suite"] & SpecMutantAdapters["suite"];
  readonly mechanical: MechanicalAdapters["mechanical"];
  readonly git: MechanicalAdapters["git"];
  readonly typecheck: SpecMutantAdapters["typecheck"];
  readonly witness: SpecMutantAdapters["witness"];
  /** Sandboxes exclude the output directory, which is given relative to the project root. */
  sandbox(outputDir: string): SpecMutantAdapters["sandbox"];
  metadata(projectRoot: string): Promise<RunMetadata>;
  /** Resolves the project root through symbolic links (9.26). Absent in tests whose root is a fake path. */
  realpath?(path: string): Promise<string>;
  /** Removes leftover Sandboxes at startup (5.20). Absent in tests that need no cleanup. */
  removeLeftovers?(projectRoot: string): Promise<number>;
  /** Process and child runner for the SIGINT and SIGTERM handlers (9.15). Absent in tests that need none. */
  readonly shutdown?: Pick<ShutdownOptions, "process" | "runner">;
}

const COVERAGE_ORDER: readonly CoverageStatus[] = ["guarded", "unguarded", "unattacked", "skipped"];

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Runs one command and returns the process exit code (Requirements 9.1, 9.2, 9.6-9.10). */
export async function runCli(argv: readonly string[], deps: CliDeps): Promise<number> {
  const parsed = parseArgs(argv, deps.cwd);
  if (!parsed.ok) {
    deps.stderr(`${parsed.error.message}\n\n${USAGE_TEXT}`);
    return 1;
  }
  const fail = (message: string): number => {
    deps.stderr(`${message.replace(/\n$/, "")}\n`);
    return 1;
  };

  try {
    const audit = await runAudit(parsed.value, deps);
    if (!audit.ok) return fail(formatAuditFailure(audit.error));

    const { coverage, reportPath, verdictPath, historyPath, scope } = audit.value;
    const lines = [
      `Scope: ${scope}`,
      `Surviving spec mutants: ${coverage.survivingSpecMutants}`,
      "Criteria:",
    ];
    for (const status of COVERAGE_ORDER) {
      const count = coverage.coverage.filter((c) => c.status === status).length;
      lines.push(`  ${status}: ${count}`);
    }
    lines.push(
      // 9.21: a spec-only run has no strays and no StrykerJS figure.
      scope === "spec-only" ? "Strays: not run" : `Strays: ${coverage.strays}`,
      ...(scope === "spec-only"
        ? []
        : [
            `killing tests outside the baseline: ${audit.value.unmatchedKillingTests ?? 0}`,
            // 9.23: the count and the sorted paths appear only in this summary.
            // 9.25: the stage sets `unrunTestFiles` only when StrykerJS started (3.10).
            ...(audit.value.unrunTestFiles === undefined
              ? []
              : [
                  `test files outside the StrykerJS run: ${audit.value.unrunTestFiles.count}`,
                  ...audit.value.unrunTestFiles.paths,
                ]),
          ]),
      "Written:",
      `  ${reportPath}`,
      `  ${verdictPath}`,
      `  ${historyPath}`,
    );
    deps.stdout(`${lines.join("\n")}\n`);
    return 0;
  } catch (error) {
    return fail(messageOf(error));
  }
}

const readVersion = async (packageJson: string): Promise<string | undefined> => {
  try {
    const parsed: unknown = JSON.parse(await readFile(packageJson, "utf8"));
    const version = (parsed as { version?: unknown }).version;
    return typeof version === "string" ? version : undefined;
  } catch {
    return undefined;
  }
};

/** Version of an installed package, found by walking up the node_modules folders. */
const installedVersion = async (name: string, from: string): Promise<string> => {
  let dir = from;
  for (;;) {
    const found = await readVersion(join(dir, "node_modules", name, "package.json"));
    if (found !== undefined) return found;
    const parent = dirname(dir);
    if (parent === dir) return "unknown";
    dir = parent;
  }
};

export const gitCommit = async (cwd: string): Promise<string> => {
  const result = await ProcessRunner.run("git", ["rev-parse", "HEAD"], {
    cwd,
    env: withoutGitLocation(process.env),
  });
  return result.spawnError !== undefined || result.exitCode !== 0
    ? "unknown"
    : result.stdout.trim();
};

const defaultMetadata = async (projectRoot: string): Promise<RunMetadata> => ({
  gitCommit: await gitCommit(projectRoot),
  seed: 0,
  engineVersion:
    (await readVersion(fileURLToPath(new URL("../../package.json", import.meta.url)))) ?? "unknown",
  nodeVersion: process.version,
  strykerVersion: await installedVersion("@stryker-mutator/core", projectRoot),
  vitestVersion: await installedVersion("vitest", projectRoot),
  typescriptVersion: await installedVersion("typescript", projectRoot),
  timestamp: new Date().toISOString(),
});

/** Production adapters. */
export const createDefaultDeps = (): CliDeps => {
  const base = createFileSystem();
  return {
    cwd: process.cwd(),
    stdout: (text) => {
      process.stdout.write(text);
    },
    stderr: (text) => {
      process.stderr.write(text);
    },
    fs: {
      readFile: (path) => base.readFile(path),
      writeFile: (path, content) => base.writeFile(path, content),
      exists: (path) => base.exists(path),
      listEntries: (root) => base.listEntries(root),
      async listDir(path) {
        try {
          return ok(await readdir(path));
        } catch (error) {
          return err(`Cannot list ${path}: ${messageOf(error)}`);
        }
      },
    },
    suite: SuiteRunner,
    mechanical: MechanicalRunner,
    git: { diff: (ref, cwd) => Git.diff(ref, cwd) },
    typecheck: Typecheck,
    witness: WitnessRunner,
    sandbox: (outputDir) => ({
      create: (root, id) => Sandbox.create(root, id, { outputDir }),
      destroy: (handle) => base.removeDir(handle.root),
    }),
    metadata: defaultMetadata,
    realpath: (path) => realpath(path),
    removeLeftovers: (projectRoot) => removeLeftoverSandboxes(projectRoot),
    shutdown: { process, runner: ProcessRunner },
  };
};

const isEntryPoint = async (): Promise<boolean> => {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return (await realpath(entry)) === (await realpath(fileURLToPath(import.meta.url)));
  } catch {
    return false;
  }
};

if (await isEntryPoint()) {
  const argv = process.argv.slice(2);
  // `init` has its own parser, so that the audit's parser stays as it is (agents-power 4.8).
  process.exitCode =
    argv[0] === "init"
      ? await runInit(argv.slice(1), createInitDeps())
      : await runCli(argv, createDefaultDeps());
}
