// The Lock is on for `examples/pricing` (agent-guard Requirements 1.6, 13.10 and 13.22). The
// Lock_Config `trickortest.lock.json` at the repository root lists that project as the only
// Lock_Project, so the Lock does not enforce locked tests in `packages/engine` or `apps/viewer`;
// it lists the Launcher, which lives outside the project, in `files`; and it is written as Biome
// formats it, because once a person has run the refresh it is locked and cannot be reformatted.
import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type LockConfig, lockConfigSchema } from "../../src/report/lock-config.js";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const REPO = resolve(ENGINE, "..", "..");
const BIOME = join(REPO, "node_modules", "@biomejs", "biome", "bin", "biome");

const LOCK_CONFIG = "trickortest.lock.json";
const LAUNCHER = "packages/engine/launcher/lock-launch.mjs";

/** The Lock_Config of the repository, parsed with its schema. A missing file fails, naming it. */
const readLockConfig = (): LockConfig => {
  let text: string;
  try {
    text = readFileSync(join(REPO, LOCK_CONFIG), "utf8");
  } catch (error) {
    throw new Error(`${LOCK_CONFIG} cannot be read at the repository root (${String(error)})`);
  }
  return lockConfigSchema.parse(JSON.parse(text));
};

/** True when `path`, relative to the repository root, names a regular file. */
const isRegularFile = (path: string): boolean => {
  try {
    return lstatSync(join(REPO, path)).isFile();
  } catch {
    return false;
  }
};

/**
 * Runs `biome check` on one file of the repository, with no shell, and returns the problem it
 * reports, naming the file, or nothing when Biome passes the file as it is.
 */
const biomeProblem = (file: string): string | undefined => {
  const result = spawnSync(process.execPath, [BIOME, "check", file], {
    cwd: REPO,
    encoding: "utf8",
  });
  const output = `${result.stdout}${result.stderr}`;
  if (result.status === 0 && !/would have printed|differs/i.test(output)) return undefined;
  return `${file}: biome check reports a difference (exit ${String(result.status)})`;
};

describe("the Lock_Config of this repository", () => {
  it("13.10 trickortest.lock.json lists examples/pricing as the only Lock_Project, so packages/engine and apps/viewer are not covered", () => {
    expect(readLockConfig().projects.map((project) => project.path)).toEqual(["examples/pricing"]);
  });

  it('13.10 the Lock_Project examples/pricing has the Test_Folders ["test"]', () => {
    expect(readLockConfig().projects[0]?.testFolders).toEqual(["test"]);
  });

  it("1.6 the Lock_Config lists the Launcher in a files list", () => {
    expect(readLockConfig().projects.flatMap((project) => project.files)).toContain(LAUNCHER);
  });

  it("1.6 every path in a files list of the Lock_Config names an existing regular file", () => {
    const notFound = readLockConfig()
      .projects.flatMap((project) => project.files)
      .filter((path) => !isRegularFile(path));
    expect(notFound).toEqual([]);
  });

  it("13.22 biome check reports no difference for trickortest.lock.json", () => {
    expect(biomeProblem(LOCK_CONFIG)).toBeUndefined();
  });
});
