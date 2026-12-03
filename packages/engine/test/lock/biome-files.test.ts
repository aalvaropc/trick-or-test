// The Lock's files are written as Biome formats them, and Biome never rewrites the generated
// Manifest (agent-guard Requirement 13.22): the pre-commit hook runs `biome check --write` on
// staged files, and a Locked_File that Biome reformats differs from the Manifest at once.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const REPO = resolve(ENGINE, "..", "..");
const BIOME = join(REPO, "node_modules", "@biomejs", "biome", "bin", "biome");

/** The five hook files of the Lock and the Launcher, relative to the repository root. */
const LOCK_FILES = [
  ".kiro/hooks/lock-pre-write.json",
  ".kiro/hooks/lock-pre-shell.json",
  ".kiro/hooks/lock-post.json",
  ".kiro/hooks/lock-notice.json",
  ".kiro/hooks/lock-stop.json",
  "packages/engine/launcher/lock-launch.mjs",
] as const;

const biomeConfigSchema = z.object({
  files: z.object({ includes: z.array(z.string()) }),
  formatter: z.record(z.string(), z.unknown()),
});

const readBiomeConfig = (): z.infer<typeof biomeConfigSchema> =>
  biomeConfigSchema.parse(JSON.parse(readFileSync(join(REPO, "biome.json"), "utf8")));

/**
 * Runs `biome check` on one file under `cwd`, with no shell, and returns the problem it reports,
 * naming the file, or nothing when Biome passes the file as it is.
 */
const biomeProblem = (cwd: string, file: string): string | undefined => {
  const result = spawnSync(process.execPath, [BIOME, "check", file], {
    cwd,
    encoding: "utf8",
  });
  const output = `${result.stdout}${result.stderr}`;
  if (result.status === 0 && !/would have printed|differs/i.test(output)) return undefined;
  return `${file}: biome check reports a difference (exit ${String(result.status)})`;
};

describe("the Biome rules for the Lock's files", () => {
  let dir = "";

  afterEach(() => {
    if (dir !== "") removeTempDir(dir);
    dir = "";
  });

  it("13.22 biome.json lists !trickortest.manifest.json in files.includes", () => {
    expect(readBiomeConfig().files.includes).toContain("!trickortest.manifest.json");
  });

  it.each(LOCK_FILES)("13.22 biome check reports no difference for %s", (file) => {
    expect(biomeProblem(REPO, file)).toBeUndefined();
  });

  it("13.22 a hook file with a changed indent fails, naming the file", () => {
    dir = makeTempDir("tot-biome-files");
    writeFileSync(
      join(dir, "biome.json"),
      `${JSON.stringify({ formatter: readBiomeConfig().formatter })}\n`,
    );
    mkdirSync(join(dir, ".kiro", "hooks"), { recursive: true });
    const file = ".kiro/hooks/lock-stop.json";
    cpSync(join(REPO, file), join(dir, file));
    expect(biomeProblem(dir, file)).toBeUndefined();
    const text = readFileSync(join(dir, file), "utf8");
    writeFileSync(join(dir, file), text.replaceAll("\n  ", "\n    "));
    expect(biomeProblem(dir, file)).toBe(
      ".kiro/hooks/lock-stop.json: biome check reports a difference (exit 1)",
    );
  });
});
