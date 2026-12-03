import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mainPost } from "../../src/lock/shell/post.js";
import { sha256, writeLockConfig, writeLockedState } from "../helpers/lock-decoy-state.js";
import { runMain } from "../helpers/lock-entry.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const LAUNCHER = fileURLToPath(new URL("../../launcher/lock-launch.mjs", import.meta.url));
const BUILT_POST = fileURLToPath(new URL("../../dist/hooks/lock-post.js", import.meta.url));

/** The budget of Requirement 5.12 for one run of the Post_Hook, in milliseconds. */
const BUDGET_MS = 2000;
const FILE_COUNT = 200;
const FILE_SIZE = 10 * 1024;

/** 200 Locked_Files of 10 KiB each, each with other bytes. */
const files = (): Record<string, string> =>
  Object.fromEntries(
    Array.from({ length: FILE_COUNT }, (_, k) => {
      const name = `test/t${String(k).padStart(3, "0")}.test.ts`;
      const head = `// file ${k}\n`;
      return [name, head + "x".repeat(FILE_SIZE - head.length)];
    }),
  );

const postEvent = (root: string): string =>
  JSON.stringify({
    session_id: "sess_00000000-0000-4000-8000-000000000000",
    hook_event_name: "PostToolUse",
    cwd: root,
    tool_name: "execute_bash",
    tool_input: {
      command: "npm test",
      description: null,
      cwd: null,
      run_in_background: false,
      timeout: null,
    },
    tool_response: "Output:\n\n\nExit Code: 0",
  });

const inProcess = async (root: string): Promise<number> => {
  const started = performance.now();
  const run = await runMain(mainPost, root, postEvent(root));
  const elapsed = performance.now() - started;
  expect(run).toEqual({ code: 0, stdout: "", stderr: "" });
  return elapsed;
};

const asProcess = (root: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const started = performance.now();
    const child = spawn(process.execPath, [LAUNCHER, "lock-post"], {
      cwd: root,
      env: { PATH: process.env.PATH ?? "" },
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(performance.now() - started);
      else reject(new Error(`lock-post exited with ${code}`));
    });
    child.stdin.end(postEvent(root));
  });

/** One warm-up run that is not measured, then the best of three measured runs. */
const bestOfThree = async (run: () => Promise<number>): Promise<number> => {
  await run();
  const times: number[] = [];
  for (let k = 0; k < 3; k++) times.push(await run());
  return Math.min(...times);
};

let root: string;
let manifest: Readonly<Record<string, string>>;

beforeAll(() => {
  root = makeTempDir("lock-post-timing");
  writeLockConfig(root, [{ path: ".", testFolders: ["test"] }]);
  manifest = writeLockedState(root, { files: files() }).entries;
});

afterAll(() => {
  removeTempDir(root);
});

describe("the time of the Post_Hook on 200 Locked_Files of 10 KiB", () => {
  it("5.12 an unchanged Decoy is compared within 2000 ms in process, and the time as a process is printed", async () => {
    if (!existsSync(BUILT_POST)) throw new Error("run npm run build -w trick-or-test first");
    const inside = await bestOfThree(() => inProcess(root));
    const outside = await bestOfThree(() => asProcess(root));
    console.log(`post-hook in process: ${Math.round(inside)} ms`);
    console.log(`post-hook as process: ${Math.round(outside)} ms`);
    expect(inside).toBeLessThanOrEqual(BUDGET_MS);
  }, 30_000);

  it("5.12 a Decoy with one changed file is restored within the same budget in process", async () => {
    const path = "test/t100.test.ts";
    const changeAndRestore = async (): Promise<number> => {
      writeFileSync(join(root, path), "changed");
      const elapsed = await inProcess(root);
      expect(sha256(readFileSync(join(root, path)))).toBe(manifest[path]);
      return elapsed;
    };
    expect(await bestOfThree(changeAndRestore)).toBeLessThanOrEqual(BUDGET_MS);
  }, 30_000);
});
