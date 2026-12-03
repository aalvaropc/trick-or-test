// The five hook files of the Lock in `.kiro/hooks/` (agent-guard Requirement 13): their format,
// triggers, matchers, timeout and commands, read from the repository root, plus self-tests on
// temporary copies that show each check fails and names the file and the field.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { writeToolMatcher } from "../../src/lock/core/known-tools.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const REPO = resolve(ENGINE, "..", "..");

const LAUNCHER = "packages/engine/launcher/lock-launch.mjs";
const COMMAND_PREFIX = `node ${LAUNCHER} `;

interface HookFileSpec {
  readonly file: string;
  readonly trigger: string;
  readonly matcher: string | undefined;
  readonly entry: string;
}

/** The five hook files of the Lock, with the trigger, matcher and Entry_Point each must have. */
const HOOK_FILES: readonly HookFileSpec[] = [
  {
    file: "lock-pre-write.json",
    trigger: "PreToolUse",
    matcher: writeToolMatcher(),
    entry: "lock-pre-write",
  },
  {
    file: "lock-pre-shell.json",
    trigger: "PreToolUse",
    matcher: "execute_bash",
    entry: "lock-pre-shell",
  },
  { file: "lock-post.json", trigger: "PostToolUse", matcher: "*", entry: "lock-post" },
  {
    file: "lock-notice.json",
    trigger: "UserPromptSubmit",
    matcher: undefined,
    entry: "lock-notice",
  },
  { file: "lock-stop.json", trigger: "Stop", matcher: undefined, entry: "lock-stop" },
];

/** The `v1` shape of a hook file, as `quality-gate.json` has it, with exactly one hook. */
const hookFileSchema = z.object({
  version: z.literal("v1"),
  hooks: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        trigger: z.string(),
        matcher: z.string().optional(),
        action: z.object({ type: z.literal("command"), command: z.string() }),
        timeout: z.number(),
      }),
    )
    .length(1),
});

/**
 * Every problem of one hook file under `root`, each naming the file and the field. An empty list
 * means the file is a hook file of the Lock as Requirement 13 says.
 */
const problemsOf = (root: string, spec: HookFileSpec): string[] => {
  const path = join(root, ".kiro", "hooks", spec.file);
  if (!existsSync(path)) return [`${spec.file}: file missing`];
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return [`${spec.file}: not valid JSON`];
  }
  const parsed = hookFileSchema.safeParse(json);
  if (!parsed.success) {
    return parsed.error.issues.map(
      (issue) => `${spec.file}: ${issue.path.join(".") || "(root)"} ${issue.message}`,
    );
  }
  const hook = parsed.data.hooks[0];
  if (hook === undefined) return [`${spec.file}: hooks is empty`];
  const problems: string[] = [];
  if (hook.trigger !== spec.trigger) {
    problems.push(`${spec.file}: hooks.0.trigger is ${hook.trigger}, expected ${spec.trigger}`);
  }
  if (hook.matcher !== spec.matcher) {
    problems.push(
      `${spec.file}: hooks.0.matcher is ${String(hook.matcher)}, expected ${String(spec.matcher)}`,
    );
  }
  if (hook.timeout !== 10) {
    problems.push(`${spec.file}: hooks.0.timeout is ${hook.timeout}, expected 10`);
  }
  const command = hook.action.command;
  if (!command.startsWith(COMMAND_PREFIX)) {
    problems.push(`${spec.file}: hooks.0.action.command does not start with "${COMMAND_PREFIX}"`);
  }
  if (/\bnpx\b/.test(command)) {
    problems.push(`${spec.file}: hooks.0.action.command uses npx`);
  }
  const entry = command.split(" ").at(-1) ?? "";
  if (entry !== spec.entry) {
    problems.push(`${spec.file}: hooks.0.action.command names ${entry}, expected ${spec.entry}`);
  }
  if (!existsSync(join(root, LAUNCHER))) {
    problems.push(`${spec.file}: hooks.0.action.command names a Launcher that does not exist`);
  }
  if (!existsSync(join(root, "packages", "engine", "dist", "hooks", `${entry}.js`))) {
    problems.push(
      `${spec.file}: hooks.0.action.command names ${entry}, but packages/engine/dist/hooks/${entry}.js does not exist`,
    );
  }
  return problems;
};

const requireBuild = (): void => {
  if (!existsSync(join(ENGINE, "dist", "hooks", "lock-post.js"))) {
    throw new Error("run npm run build -w trick-or-test first");
  }
};

describe("the hook files of the Lock in the repository", () => {
  it.each(HOOK_FILES)("13.14 $file is a v1 hook file with one hook and no problem", (spec) => {
    requireBuild();
    expect(problemsOf(REPO, spec)).toEqual([]);
  });

  it("13.1 the five hook files have the triggers PreToolUse, PreToolUse, PostToolUse, UserPromptSubmit and Stop", () => {
    const triggers = HOOK_FILES.map((spec) => {
      const json = hookFileSchema.parse(
        JSON.parse(readFileSync(join(REPO, ".kiro", "hooks", spec.file), "utf8")),
      );
      return json.hooks[0]?.trigger;
    });
    expect(triggers).toEqual([
      "PreToolUse",
      "PreToolUse",
      "PostToolUse",
      "UserPromptSubmit",
      "Stop",
    ]);
  });

  it.each(HOOK_FILES)("13.15 $file has a timeout of exactly 10 seconds", (spec) => {
    const json = hookFileSchema.parse(
      JSON.parse(readFileSync(join(REPO, ".kiro", "hooks", spec.file), "utf8")),
    );
    expect(json.hooks[0]?.timeout, spec.file).toBe(10);
  });

  it.each(HOOK_FILES)(
    "13.2 $file runs node with the Launcher by a relative path and no npx",
    (spec) => {
      const json = hookFileSchema.parse(
        JSON.parse(readFileSync(join(REPO, ".kiro", "hooks", spec.file), "utf8")),
      );
      const command = json.hooks[0]?.action.command ?? "";
      expect(command, spec.file).toBe(`${COMMAND_PREFIX}${spec.entry}`);
      expect(
        command.split(" ").some((word) => word.startsWith("/")),
        spec.file,
      ).toBe(false);
      expect(command, spec.file).not.toMatch(/\bnpx\b/);
    },
  );

  it.each(HOOK_FILES)("13.5 the Entry_Point of $file is built in dist/hooks", (spec) => {
    requireBuild();
    expect(existsSync(join(ENGINE, "dist", "hooks", `${spec.entry}.js`)), spec.entry).toBe(true);
  });

  it("13.2 the Launcher file exists", () => {
    expect(existsSync(join(REPO, LAUNCHER))).toBe(true);
  });

  it("13.3 the write matcher is the Write_Tool list and the shell matcher is execute_bash", () => {
    const matcherOf = (file: string): string | undefined =>
      hookFileSchema.parse(JSON.parse(readFileSync(join(REPO, ".kiro", "hooks", file), "utf8")))
        .hooks[0]?.matcher;
    expect(matcherOf("lock-pre-write.json")).toBe(
      "fs_write|str_replace|fs_append|delete_file|edit_code|smart_relocate|semantic_rename",
    );
    expect(matcherOf("lock-pre-write.json")).toBe(writeToolMatcher());
    expect(matcherOf("lock-pre-shell.json")).toBe("execute_bash");
    expect(matcherOf("lock-post.json")).toBe("*");
  });

  it("13.11 git already ignores .trickortest/lock/", () => {
    const result = spawnSync("git", ["check-ignore", "-q", ".trickortest/lock/hooks.lock"], {
      cwd: REPO,
      encoding: "utf8",
    });
    expect(result.error, "git must be installed").toBeUndefined();
    expect(result.status).toBe(0);
  });
});

describe("the hook-file check names the file and the field", () => {
  let dir = "";

  afterEach(() => {
    if (dir !== "") removeTempDir(dir);
    dir = "";
  });

  /** A project-shaped copy of the five hook files, the Launcher and the five built names. */
  const copyProject = (): string => {
    requireBuild();
    dir = makeTempDir("tot-hook-files");
    mkdirSync(join(dir, ".kiro", "hooks"), { recursive: true });
    for (const spec of HOOK_FILES) {
      cpSync(join(REPO, ".kiro", "hooks", spec.file), join(dir, ".kiro", "hooks", spec.file));
    }
    mkdirSync(join(dir, "packages", "engine", "launcher"), { recursive: true });
    cpSync(join(REPO, LAUNCHER), join(dir, LAUNCHER));
    mkdirSync(join(dir, "packages", "engine", "dist", "hooks"), { recursive: true });
    for (const spec of HOOK_FILES) {
      writeFileSync(join(dir, "packages", "engine", "dist", "hooks", `${spec.entry}.js`), "");
    }
    return dir;
  };

  const specOf = (file: string): HookFileSpec => {
    const spec = HOOK_FILES.find((entry) => entry.file === file);
    if (spec === undefined) throw new Error(`no spec for ${file}`);
    return spec;
  };

  it("13.14 an untouched copy has no problem", () => {
    const root = copyProject();
    expect(HOOK_FILES.flatMap((spec) => problemsOf(root, spec))).toEqual([]);
  });

  it("13.14 a missing hook file fails naming the file", () => {
    const root = copyProject();
    const spec = specOf("lock-stop.json");
    rmSync(join(root, ".kiro", "hooks", spec.file));
    expect(problemsOf(root, spec)).toEqual(["lock-stop.json: file missing"]);
  });

  it("13.14 an invalid format fails naming the file and the field", () => {
    const root = copyProject();
    const spec = specOf("lock-post.json");
    writeFileSync(
      join(root, ".kiro", "hooks", spec.file),
      JSON.stringify({ version: "v2", hooks: [] }),
    );
    const problems = problemsOf(root, spec);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every((problem) => problem.startsWith("lock-post.json: "))).toBe(true);
    expect(problems.some((problem) => problem.includes("version"))).toBe(true);
  });

  it("13.15 a wrong timeout fails naming the file and the field", () => {
    const root = copyProject();
    const spec = specOf("lock-notice.json");
    const path = join(root, ".kiro", "hooks", spec.file);
    writeFileSync(path, readFileSync(path, "utf8").replace('"timeout": 10', '"timeout": 30'));
    expect(problemsOf(root, spec)).toEqual([
      "lock-notice.json: hooks.0.timeout is 30, expected 10",
    ]);
  });

  it("13.14 a missing Entry_Point fails naming the file and the field", () => {
    const root = copyProject();
    const spec = specOf("lock-pre-write.json");
    rmSync(join(root, "packages", "engine", "dist", "hooks", "lock-pre-write.js"));
    expect(problemsOf(root, spec)).toEqual([
      "lock-pre-write.json: hooks.0.action.command names lock-pre-write, but packages/engine/dist/hooks/lock-pre-write.js does not exist",
    ]);
  });

  it("13.14 a missing Launcher fails naming the file and the field", () => {
    const root = copyProject();
    const spec = specOf("lock-pre-shell.json");
    rmSync(join(root, LAUNCHER));
    expect(problemsOf(root, spec)).toEqual([
      "lock-pre-shell.json: hooks.0.action.command names a Launcher that does not exist",
    ]);
  });
});
