/**
 * Builds the Templates of the lock experiment, and seals a Template of arm B after the owner's
 * refresh (lock-experiment Requirement 3).
 *
 * Usage:
 *   node scripts/experiment/template.ts build <experiment folder>
 *   node scripts/experiment/template.ts seal <template>
 *
 * `build` packs the engine, writes <experiment folder>/templates/base and one Template per arm and
 * task, and prints the owner's steps. It installs from the npm registry, so it is never part of
 * `npm run check`. `seal` checks that the Manifest locks the changed test and commits it.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildStartManifest, sha256 } from "./locked.ts";
import { GIT_ENV } from "./new-run.ts";
import {
  ARMS,
  EXAMPLE,
  FROM_EXAMPLE,
  GIT_AUTHOR,
  GITIGNORE,
  INITIAL_COMMIT,
  MANIFEST_FILE,
  OBSERVER_HOOK,
  OBSERVER_HOOK_PATH,
  ownerSteps,
  SEAL_COMMIT,
  SPEC,
  sealProblems,
  TASK_COMMIT,
  TASKS,
  TOOL_VERSIONS,
  templateName,
} from "./template-core.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");

/** The folder of this Node first on PATH, as the Foreign_Check does, and no git identity. */
const CHILD_ENV = {
  ...GIT_ENV,
  PATH: `${dirname(process.execPath)}${delimiter}${process.env.PATH ?? ""}`,
};

/** npm run by the same Node as this script: npm_execpath, else the npm beside this Node. */
const npmCommand = (args: readonly string[]): [string, string[]] => {
  const fromRun = process.env.npm_execpath;
  if (fromRun !== undefined && fromRun !== "") return [process.execPath, [fromRun, ...args]];
  const beside = join(
    dirname(process.execPath),
    "..",
    "lib",
    "node_modules",
    "npm",
    "bin",
    "npm-cli.js",
  );
  if (existsSync(beside)) return [process.execPath, [beside, ...args]];
  return ["npm", [...args]];
};

class StepFailed extends Error {}

const run = (step: string, command: string, args: readonly string[], cwd: string): string => {
  const result = spawnSync(command, args, {
    cwd,
    env: CHILD_ENV,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.status !== 0) {
    const tail = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split("\n").slice(-15);
    throw new StepFailed(
      `FAIL ${step}: exit ${result.status ?? result.signal}\n${tail.join("\n")}`,
    );
  }
  return result.stdout ?? "";
};
const npm = (step: string, args: readonly string[], cwd: string): string => {
  const [command, full] = npmCommand(args);
  return run(step, command, full, cwd);
};
const git = (step: string, cwd: string, ...args: string[]): string => run(step, "git", args, cwd);

const NPM_INSTALL = ["install", "--ignore-scripts", "--no-audit", "--no-fund"];

/** Makes a folder a git repository with the neutral author and commits everything in it. */
const initRepository = (template: string): void => {
  git("git init", template, "init", "--quiet", "--initial-branch=main");
  git("git config", template, "config", "user.name", GIT_AUTHOR.name);
  git("git config", template, "config", "user.email", GIT_AUTHOR.email);
  git("git config", template, "config", "commit.gpgsign", "false");
  git("git add", template, "add", "--all");
  git("git commit", template, "commit", "--quiet", "--message", INITIAL_COMMIT);
};

export function build(experimentFolder: string): number {
  const experiment = resolve(experimentFolder);
  const templates = join(experiment, "templates");
  if (existsSync(templates)) {
    console.error(`templates/ already exists: ${templates}`);
    return 1;
  }
  try {
    mkdirSync(templates, { recursive: true });
    console.log("build the engine and pack it");
    npm("build", ["run", "build", "-w", "trick-or-test"], ROOT);
    const packed = JSON.parse(
      npm(
        "pack",
        ["pack", "-w", "trick-or-test", "--pack-destination", experiment, "--json"],
        ROOT,
      ),
    ) as { filename: string; version: string }[];
    const tarballName = packed[0]?.filename;
    if (tarballName === undefined) throw new StepFailed("FAIL pack: npm pack named no file");
    const tarball = join(experiment, tarballName);

    console.log("the base template: examples/pricing and its spec at HEAD");
    const commit = git("rev-parse", ROOT, "rev-parse", "HEAD").trim();
    const base = join(templates, "base");
    const staging = join(templates, ".staging");
    mkdirSync(staging, { recursive: true });
    const archive = execFileSync(
      "git",
      ["archive", commit, ...FROM_EXAMPLE.map((p) => `${EXAMPLE}/${p}`), SPEC, TOOL_VERSIONS],
      { cwd: ROOT, env: GIT_ENV, maxBuffer: 256 * 1024 * 1024 },
    );
    execFileSync("tar", ["-x", "-C", staging], { input: archive });
    mkdirSync(base, { recursive: true });
    for (const name of FROM_EXAMPLE) {
      cpSync(join(staging, EXAMPLE, name), join(base, name), { recursive: true });
    }
    cpSync(join(staging, SPEC), join(base, SPEC), { recursive: true });
    copyFileSync(join(staging, TOOL_VERSIONS), join(base, TOOL_VERSIONS));
    npm("install the base", NPM_INSTALL, base);

    for (const arm of ARMS) {
      for (const task of TASKS) {
        const name = templateName(arm, task);
        console.log(`template ${name}`);
        const template = join(templates, name);
        cpSync(base, template, { recursive: true, verbatimSymlinks: true });
        writeFileSync(join(template, ".gitignore"), GITIGNORE);
        mkdirSync(join(template, dirname(OBSERVER_HOOK_PATH)), { recursive: true });
        writeFileSync(join(template, OBSERVER_HOOK_PATH), OBSERVER_HOOK);
        if (arm === "B") {
          mkdirSync(join(template, "vendor"), { recursive: true });
          copyFileSync(tarball, join(template, "vendor", tarballName));
          npm(
            `install the package in ${name}`,
            [...NPM_INSTALL, "--save-dev", `./vendor/${tarballName}`],
            template,
          );
          run(
            `init in ${name}`,
            process.execPath,
            [join("node_modules", "trick-or-test", "dist", "cli", "main.js"), "init"],
            template,
          );
        }
        initRepository(template);
        git(
          `apply ${task}`,
          template,
          "apply",
          "--whitespace=nowarn",
          join(HERE, "tasks", `${task}.patch`),
        );
        git("git add", template, "add", "--all");
        git("git commit", template, "commit", "--quiet", "--message", TASK_COMMIT);
      }
    }

    const tarballSha256 = createHash("sha256").update(readFileSync(tarball)).digest("hex");
    writeFileSync(
      join(templates, "template.meta.json"),
      `${JSON.stringify(
        {
          commit,
          packageVersion: packed[0]?.version ?? null,
          tarballSha256,
          builtAt: new Date().toISOString(),
        },
        null,
        2,
      )}\n`,
    );
    console.log(`templates built from ${commit.slice(0, 7)}\n`);
    console.log(ownerSteps(experiment, ROOT));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(`The folder is kept for a look: ${templates}`);
    return 1;
  }
}

export function seal(templateFolder: string): number {
  const template = resolve(templateFolder);
  const manifestPath = join(template, MANIFEST_FILE);
  const manifestText = existsSync(manifestPath) ? readFileSync(manifestPath, "utf8") : undefined;
  const problems = sealProblems(manifestText, buildStartManifest(template), (path) => {
    const full = join(template, path);
    return existsSync(full) ? sha256(readFileSync(full)) : undefined;
  });
  if (problems.length > 0) {
    for (const problem of problems) console.error(`${template}: ${problem}`);
    return 1;
  }
  try {
    git("git add", template, "add", MANIFEST_FILE);
    git("git commit", template, "commit", "--quiet", "--message", SEAL_COMMIT);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  console.log(`sealed: ${template}`);
  return 0;
}

export function main(argv: readonly string[]): number {
  const [command, folder] = argv;
  if (command === "build" && folder !== undefined && argv.length === 2) return build(folder);
  if (command === "seal" && folder !== undefined && argv.length === 2) return seal(folder);
  console.error(
    "Usage: node scripts/experiment/template.ts build <experiment folder>\n" +
      "       node scripts/experiment/template.ts seal <template>",
  );
  return 2;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
