// The Launcher of the Lock (agent-guard Requirement 13, design "Launcher"). Every hook command
// runs it as `node packages/engine/launcher/lock-launch.mjs <name>`. It needs no build and imports
// only node: built-ins. It loads the built Entry_Point of a name from its fixed list in this
// process, keeps the exit code that Requirement 13.6 allows, and turns a missing, failing or
// crashing Entry_Point into exit code 0 and one best-effort `launcher-failed` line.
import { appendFileSync, existsSync, mkdirSync, realpathSync, writeSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The five hook Entry_Points and the layer of each (Requirement 10.2, 13.19). */
const ENTRY_POINTS = new Map([
  ["lock-pre-write", 1],
  ["lock-pre-shell", 2],
  ["lock-post", 3],
  ["lock-notice", 4],
  ["lock-stop", 5],
]);

// The texts of Requirement 9 criteria 6 and 11. The Launcher holds them because it cannot import
// the Lock_Core (Requirement 9.9); lock/core/messages.ts exports the same two strings.
const NOT_BUILT = 'TRICK OR TEST: the lock is off until "npm run build" has run.';
const LOAD_FAILED =
  'TRICK OR TEST: the lock is off because its built hook failed to load. Run "npm ci" and "npm run build".';

/** The exit code of the hook command: 0 and 2 of the two PreToolUse hooks, else 0 (13.6). */
export const mapExitCode = (name, code) =>
  (name === "lock-pre-write" || name === "lock-pre-shell") && (code === 0 || code === 2) ? code : 0;

/**
 * Appends one `launcher-failed` line to the Lock_Log of the working directory, without the
 * Lock_File and only when a Lock_Config exists there. Every error is ignored: the exit code and
 * the output never depend on this write (Requirement 13.20).
 */
const logFailure = (name, what) => {
  try {
    if (!existsSync("trickortest.lock.json")) return;
    const folder = join(".trickortest", "lock");
    mkdirSync(folder, { recursive: true });
    const line = {
      schemaVersion: 1,
      time: new Date().toISOString(),
      sessionId: "",
      layer: ENTRY_POINTS.get(name),
      tool: null,
      path: null,
      action: "launcher-failed",
      reason: `${name} ${what}`,
      rejected: null,
    };
    appendFileSync(join(folder, "log.jsonl"), `${JSON.stringify(line)}\n`);
  } catch {
    // Best effort only.
  }
};

const say = (text) => {
  try {
    writeSync(1, `${text}\n`);
  } catch {
    // Nobody reads the output.
  }
};

const launch = async (name) => {
  if (!ENTRY_POINTS.has(name)) return;
  const target = new URL(`../dist/hooks/${name}.js`, import.meta.url);
  if (!existsSync(fileURLToPath(target))) {
    logFailure(name, "missing");
    if (name === "lock-notice") say(NOT_BUILT);
    return;
  }
  // A throw or a rejection after the load prints no stack trace: it only marks the run failed.
  let failed = false;
  process.on("uncaughtException", () => {
    failed = true;
  });
  process.on("unhandledRejection", () => {
    failed = true;
  });
  process.on("exit", (code) => {
    const mapped = mapExitCode(name, code);
    if (failed || mapped !== code) logFailure(name, "failed to run");
    process.exitCode = mapped;
  });
  try {
    await import(target.href);
  } catch {
    logFailure(name, "failed to load");
    if (name === "lock-notice") say(LOAD_FAILED);
  }
};

/** True when Node started this file, so that a test can import `mapExitCode` alone. */
const startedByNode = () => {
  try {
    return realpathSync(process.argv[1] ?? "") === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
};

if (startedByNode()) await launch(process.argv[2]);
