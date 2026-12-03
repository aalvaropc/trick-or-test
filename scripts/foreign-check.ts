/**
 * Foreign_Check (agents-power Requirement 7): installs the packed trick-or-test in a folder
 * outside this repository and runs it there.
 *
 * Usage: npm run check:foreign [-- --keep]
 *
 * Steps: build the package; pack it into a new folder under the operating system's temporary
 * folder; copy examples/pricing with its committed mutants and the cart-pricing spec into a
 * project folder there; install the Tarball with --ignore-scripts; run the audit with the
 * installed CLI and parse the Run_Files with the installed schemas; run the installed init; start
 * the installed MCP server and list its tools. Breeding and hunting need Kiro and are not run.
 * The folder is outside the repository on purpose: inside it, the project would resolve packages
 * from the repository's node_modules and prove nothing. Nothing in the repository is written
 * except the build output of the package.
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  checkRunFiles,
  checkToolList,
  copyPlan,
  formatStep,
  parsePackOutput,
  RUN_FILES,
  type RunFileName,
  type RunSchemas,
  SPEC,
  type StepResult,
} from "./foreign-check-core.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = join("node_modules", "trick-or-test");

/**
 * The environment of every child: the folder of this Node first on PATH, so that a `#!/usr/bin/env
 * node` shim in the Foreign_Folder starts the same Node as this script, whatever a version manager
 * would pick for a folder outside the repository.
 */
const CHILD_ENV = {
  ...process.env,
  PATH: `${dirname(process.execPath)}${delimiter}${process.env.PATH ?? ""}`,
};

/** npm, run by the same Node as this script when `npm run` started it (npm_execpath). */
const npmCommand = (args: readonly string[]): [string, readonly string[]] => {
  const execPath = process.env.npm_execpath;
  if (execPath !== undefined && execPath !== "") return [process.execPath, [execPath, ...args]];
  return [process.platform === "win32" ? "npm.cmd" : "npm", args];
};

class StepFailed extends Error {}

const report = (step: StepResult): void => {
  process.stdout.write(`${formatStep(step)}\n`);
  if (!step.ok) throw new StepFailed(step.detail);
};

/** Runs a command and returns its standard output; a non-zero exit fails the step. */
const run = (name: string, command: string, args: readonly string[], cwd: string): string => {
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd,
    env: CHILD_ENV,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.status !== 0) {
    const tail = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split("\n").slice(-15);
    report({
      name,
      ok: false,
      detail: `exit ${result.status ?? result.signal} after ${seconds} s\n${tail.join("\n")}`,
    });
  }
  process.stdout.write(`  (${command} ${args.join(" ")}: ${seconds} s)\n`);
  return result.stdout;
};

/** Runs npm with the same Node as this script. */
const runNpm = (name: string, args: readonly string[], cwd: string): string => {
  const [command, fullArgs] = npmCommand(args);
  return run(name, command, fullArgs, cwd);
};

/** Sends initialize and tools/list to the installed MCP server and returns the tools/list line. */
const listTools = (project: string): Promise<string> =>
  new Promise((done, fail) => {
    const server = spawn(
      process.execPath,
      [join(PACKAGE, "dist", "mcp", "server.js"), "--project", "."],
      { cwd: project, env: CHILD_ENV, stdio: ["pipe", "pipe", "pipe"] },
    );
    const timer = setTimeout(() => {
      server.kill();
      fail(new Error("the MCP server gave no answer to tools/list within 20 s"));
    }, 20_000);
    let buffer = "";
    let stderr = "";
    server.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    server.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      for (const line of buffer.split("\n").slice(0, -1)) {
        if (line.includes('"id":2')) {
          clearTimeout(timer);
          server.stdin.end();
          server.kill();
          done(line);
          return;
        }
      }
    });
    server.on("exit", (code) => {
      clearTimeout(timer);
      fail(new Error(`the MCP server exited with ${code}: ${stderr.trim()}`));
    });
    const send = (message: unknown): void => {
      server.stdin.write(`${JSON.stringify(message)}\n`);
    };
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "foreign-check", version: "0.0.0" },
      },
    });
    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  });

const main = async (argv: readonly string[]): Promise<number> => {
  const keep = argv.includes("--keep");
  const started = Date.now();
  const foreign = mkdtempSync(join(tmpdir(), "tot-foreign-"));
  const project = join(foreign, "project");
  process.stdout.write(`Foreign_Folder: ${foreign}\n`);
  let passed = false;
  try {
    runNpm("build", ["run", "build", "-w", "trick-or-test"], ROOT);
    report({ name: "build", ok: true });

    const packed = parsePackOutput(
      runNpm(
        "pack",
        ["pack", "-w", "trick-or-test", "--pack-destination", foreign, "--json"],
        ROOT,
      ),
    );
    if (!packed.ok) report({ name: "pack", ok: false, detail: packed.error });
    const tarball = join(foreign, packed.ok ? packed.value : "");
    report({ name: "pack", ok: existsSync(tarball), detail: `${tarball} is missing` });

    mkdirSync(project);
    for (const copy of copyPlan()) {
      cpSync(join(ROOT, copy.from), join(project, copy.to), { recursive: true });
    }
    report({ name: "copy", ok: true });

    runNpm(
      "install",
      ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev", tarball],
      project,
    );
    const installed = JSON.parse(readFileSync(join(project, PACKAGE, "package.json"), "utf8")) as {
      version: string;
    };
    report({ name: `install (trick-or-test ${installed.version})`, ok: true });

    run(
      "run",
      join(project, "node_modules", ".bin", "trick-or-test"),
      ["run", "--spec", SPEC],
      project,
    );
    const reportModule = (await import(
      pathToFileURL(join(project, PACKAGE, "dist", "report", "index.js")).href
    )) as RunSchemas & { lockConfigSchema: RunSchemas["verdictSchema"] };
    const texts: Partial<Record<RunFileName, string>> = {};
    for (const name of RUN_FILES) {
      const path = join(project, "reports", name);
      if (existsSync(path)) texts[name] = readFileSync(path, "utf8");
    }
    const problems = checkRunFiles(texts, reportModule);
    report({ name: "run and Run_Files", ok: problems.length === 0, detail: problems.join("; ") });

    run("init", process.execPath, [join(PACKAGE, "dist", "cli", "main.js"), "init"], project);
    const plan = (await import(
      pathToFileURL(join(project, PACKAGE, "dist", "core", "install-plan.js")).href
    )) as { INSTALL_SET: readonly string[]; targetPathOf(path: string): string };
    const missing = plan.INSTALL_SET.map(plan.targetPathOf).filter(
      (target) => !existsSync(join(project, target)),
    );
    const lockConfig: unknown = JSON.parse(
      readFileSync(join(project, "trickortest.lock.json"), "utf8"),
    );
    const lockOk = reportModule.lockConfigSchema.safeParse(lockConfig).success;
    report({
      name: "init",
      ok: missing.length === 0 && lockOk,
      detail:
        missing.length > 0
          ? `missing ${missing.join(", ")}`
          : "trickortest.lock.json does not parse",
    });

    const problem = checkToolList(await listTools(project));
    report({ name: "mcp tools/list", ok: problem === undefined, detail: problem ?? "" });

    passed = true;
  } catch (error) {
    if (!(error instanceof StepFailed)) {
      process.stdout.write(
        `${formatStep({ name: "unexpected", ok: false, detail: String(error) })}\n`,
      );
    }
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (passed && !keep) rmSync(foreign, { recursive: true, force: true });
  process.stdout.write(
    `${passed ? "Foreign check passed" : "Foreign check failed"} in ${seconds} s.${
      passed && !keep ? " Foreign_Folder removed." : ` Foreign_Folder kept: ${foreign}`
    }\n`,
  );
  return passed ? 0 : 1;
};

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
