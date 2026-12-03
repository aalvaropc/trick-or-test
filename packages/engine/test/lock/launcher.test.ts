import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  LAUNCHER_LOAD_FAILED_LINE,
  LAUNCHER_NOT_BUILT_LINE,
} from "../../src/lock/core/messages.js";
import { type LockLogLine, parseLockLogLines } from "../../src/report/lock-log.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const LAUNCHER = fileURLToPath(new URL("../../launcher/lock-launch.mjs", import.meta.url));
const NOT_BUILT = 'TRICK OR TEST: the lock is off until "npm run build" has run.';
const LOAD_FAILED =
  'TRICK OR TEST: the lock is off because its built hook failed to load. Run "npm ci" and "npm run build".';
const LAYERS: Record<string, number> = {
  "lock-pre-write": 1,
  "lock-pre-shell": 2,
  "lock-post": 3,
  "lock-notice": 4,
  "lock-stop": 5,
};
const HOOKS = Object.keys(LAYERS);
const THREE = ["lock-notice", "lock-stop", "lock-pre-write"];

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) removeTempDir(dir);
});

/** A project-shaped folder with a copy of the Launcher and, when asked, a Lock_Config. */
const project = (withConfig = true): string => {
  const dir = makeTempDir("lock-launcher");
  made.push(dir);
  mkdirSync(join(dir, "packages", "engine", "launcher"), { recursive: true });
  mkdirSync(join(dir, "packages", "engine", "dist", "hooks"), { recursive: true });
  writeFileSync(join(dir, "packages", "engine", "package.json"), '{ "type": "module" }\n');
  copyFileSync(LAUNCHER, join(dir, "packages", "engine", "launcher", "lock-launch.mjs"));
  if (withConfig) {
    writeFileSync(join(dir, "trickortest.lock.json"), '{ "schemaVersion": 1, "projects": [] }\n');
  }
  return dir;
};

const plant = (dir: string, name: string, source: string): void => {
  writeFileSync(join(dir, "packages", "engine", "dist", "hooks", `${name}.js`), source);
};

/** Fake Entry_Points: each stands for one way a built hook behaves. */
const FAKE = {
  failsToLoad: 'import "./does-not-exist.js";\n',
  exitCode: (code: number) => `process.exitCode = ${code};\n`,
  processExit: (code: number) => `process.exit(${code});\n`,
  throwsLater: 'setTimeout(() => {\n  throw new Error("boom");\n}, 0);\n',
  rejectsLater: 'Promise.reject(new Error("boom"));\n',
  echo: [
    'import { writeSync } from "node:fs";',
    'let data = "";',
    "for await (const chunk of process.stdin) data += chunk;",
    'writeSync(1, "out:" + data);',
    'writeSync(2, "err:" + data);',
    "",
  ].join("\n"),
};

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs the hook command as Kiro does: the Launcher by its relative path, in the project root. */
const launch = (dir: string, name: string, stdin = ""): Promise<Run> =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["packages/engine/launcher/lock-launch.mjs", name], {
      cwd: dir,
      env: { PATH: process.env.PATH ?? "" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(stdin);
  });

const logPath = (dir: string): string => join(dir, ".trickortest", "lock", "log.jsonl");
const logOf = (dir: string): LockLogLine[] => {
  if (!existsSync(logPath(dir))) return [];
  const parsed = parseLockLogLines(readFileSync(logPath(dir), "utf8"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
};
const failedLine = (name: string, what: string) => ({
  schemaVersion: 1,
  time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
  sessionId: "",
  layer: LAYERS[name],
  tool: null,
  path: null,
  action: "launcher-failed",
  reason: `${name} ${what}`,
  rejected: null,
});
const quiet = { code: 0, stdout: "", stderr: "" };

describe("the Launcher when the built Entry_Point is missing", () => {
  it.each(THREE)(
    "13.7 %s: exit 0, one launcher-failed line, and only lock-notice prints its line",
    async (name) => {
      const dir = project();
      const run = await launch(dir, name);
      const stdout = name === "lock-notice" ? `${NOT_BUILT}\n` : "";
      expect(run).toEqual({ code: 0, stdout, stderr: "" });
      expect(logOf(dir)).toEqual([failedLine(name, "missing")]);
    },
  );

  it("9.6 the line equals the text of the requirement and the export of messages.ts", async () => {
    const run = await launch(project(), "lock-notice");
    expect(run.stdout).toBe(`${NOT_BUILT}\n`);
    expect(LAUNCHER_NOT_BUILT_LINE).toBe(NOT_BUILT);
  });
});

describe("the Launcher when the built Entry_Point fails while it loads", () => {
  it.each(THREE)(
    "13.16 %s: exit 0, one launcher-failed line, and only lock-notice prints its line",
    async (name) => {
      const dir = project();
      plant(dir, name, FAKE.failsToLoad);
      const run = await launch(dir, name);
      const stdout = name === "lock-notice" ? `${LOAD_FAILED}\n` : "";
      expect(run).toEqual({ code: 0, stdout, stderr: "" });
      expect(logOf(dir)).toEqual([failedLine(name, "failed to load")]);
    },
  );

  it("9.11 the line equals the text of the requirement and the export of messages.ts", async () => {
    const dir = project();
    plant(dir, "lock-notice", FAKE.failsToLoad);
    expect((await launch(dir, "lock-notice")).stdout).toBe(`${LOAD_FAILED}\n`);
    expect(LAUNCHER_LOAD_FAILED_LINE).toBe(LOAD_FAILED);
  });
});

describe("the Launcher when the built Entry_Point fails to run", () => {
  const failures: [string, string][] = [
    ["exits with the code 1", FAKE.exitCode(1)],
    ["calls process.exit(1)", FAKE.processExit(1)],
    ["throws after it loaded", FAKE.throwsLater],
    ["rejects with no handler after it loaded", FAKE.rejectsLater],
  ];
  for (const [what, source] of failures) {
    it.each(THREE)(
      `13.21 %s ${what}: exit 0, no output, one launcher-failed line`,
      async (name) => {
        const dir = project();
        plant(dir, name, source);
        expect(await launch(dir, name)).toEqual(quiet);
        expect(logOf(dir)).toEqual([failedLine(name, "failed to run")]);
      },
    );
  }
});

describe("the launcher-failed line", () => {
  it("13.20 no line is appended when the Lock_Config is missing", async () => {
    const dir = project(false);
    plant(dir, "lock-stop", FAKE.exitCode(1));
    expect(await launch(dir, "lock-stop")).toEqual(quiet);
    expect(await launch(dir, "lock-pre-write")).toEqual(quiet);
    expect(await launch(dir, "lock-notice")).toEqual({
      code: 0,
      stdout: `${NOT_BUILT}\n`,
      stderr: "",
    });
    expect(existsSync(join(dir, ".trickortest"))).toBe(false);
  });

  it("13.21 a file in the place of the folder .trickortest/lock changes neither the exit code nor the output", async () => {
    const dir = project();
    mkdirSync(join(dir, ".trickortest"));
    writeFileSync(join(dir, ".trickortest", "lock"), "a file in the place of the folder");
    expect(await launch(dir, "lock-notice")).toEqual({
      code: 0,
      stdout: `${NOT_BUILT}\n`,
      stderr: "",
    });
    plant(dir, "lock-stop", FAKE.throwsLater);
    expect(await launch(dir, "lock-stop")).toEqual(quiet);
    plant(dir, "lock-pre-write", FAKE.exitCode(2));
    expect(await launch(dir, "lock-pre-write")).toEqual({ code: 2, stdout: "", stderr: "" });
    expect(readFileSync(join(dir, ".trickortest", "lock"), "utf8")).toBe(
      "a file in the place of the folder",
    );
  });

  it("13.20 the folder .trickortest/lock is created when it is missing", async () => {
    const dir = project();
    await launch(dir, "lock-post");
    expect(logOf(dir)).toEqual([failedLine("lock-post", "missing")]);
  });
});

describe("the Launcher with the built Entry_Point present", () => {
  it("13.6 an exit 2 stays 2 for the two PreToolUse hooks and logs nothing", async () => {
    const dir = project();
    for (const name of ["lock-pre-write", "lock-pre-shell"]) {
      plant(dir, name, FAKE.exitCode(2));
      expect(await launch(dir, name)).toEqual({ code: 2, stdout: "", stderr: "" });
      plant(dir, name, FAKE.processExit(2));
      expect(await launch(dir, name)).toEqual({ code: 2, stdout: "", stderr: "" });
    }
    expect(logOf(dir)).toEqual([]);
  });

  it("13.6 an exit 2 of lock-post, lock-notice or lock-stop becomes 0 and is logged as failed to run", async () => {
    const dir = project();
    for (const name of ["lock-post", "lock-notice", "lock-stop"]) {
      plant(dir, name, FAKE.exitCode(2));
      expect(await launch(dir, name)).toEqual(quiet);
    }
    expect(logOf(dir)).toEqual([
      failedLine("lock-post", "failed to run"),
      failedLine("lock-notice", "failed to run"),
      failedLine("lock-stop", "failed to run"),
    ]);
  });

  it("13.6 an exit 1 of a PreToolUse hook becomes 0 and is logged", async () => {
    const dir = project();
    plant(dir, "lock-pre-shell", FAKE.exitCode(1));
    expect(await launch(dir, "lock-pre-shell")).toEqual(quiet);
    expect(logOf(dir)).toEqual([failedLine("lock-pre-shell", "failed to run")]);
  });

  it("13.9 STDIN, STDOUT and STDERR pass through, and an exit 0 logs nothing", async () => {
    const dir = project();
    for (const name of HOOKS) {
      plant(dir, name, FAKE.echo);
      expect(await launch(dir, name, `{"hook":"${name}"}`)).toEqual({
        code: 0,
        stdout: `out:{"hook":"${name}"}`,
        stderr: `err:{"hook":"${name}"}`,
      });
    }
    expect(logOf(dir)).toEqual([]);
  });
});

describe("the Launcher with a name that is not in its list", () => {
  it("13.19 exits 0, prints nothing, loads no file and appends no line, and never starts lock-refresh", async () => {
    const dir = project();
    const marker = join(dir, "refresh-ran.txt");
    const writesMarker = `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(marker)}, "ran");\n`;
    plant(dir, "lock-refresh", writesMarker);
    plant(dir, "lock-other", writesMarker);
    for (const name of ["lock-refresh", "lock-other", "", "../hooks/lock-post", "lock-post.js"]) {
      expect(await launch(dir, name)).toEqual(quiet);
    }
    expect(existsSync(marker)).toBe(false);
    expect(logOf(dir)).toEqual([]);
  });
});
