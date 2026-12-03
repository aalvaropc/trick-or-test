// The fixed paths of the Lock, relative to the Lock_Root (agent-guard glossary).

export const LOCK_CONFIG_PATH = "trickortest.lock.json";
export const MANIFEST_PATH = "trickortest.manifest.json";
/** The Locked_Folder. */
export const LOCKED_FOLDER = ".kiro/hooks";
export const SCRATCH_FOLDER = ".trickortest";
/** The folder that holds the Manifest_Copy, the Store and the rest of the lock's own files. */
export const LOCK_FOLDER = ".trickortest/lock";

export const MANIFEST_COPY_PATH = `${LOCK_FOLDER}/manifest.copy.json`;
export const STORE_FOLDER = `${LOCK_FOLDER}/store`;
export const REJECTED_FOLDER = `${LOCK_FOLDER}/rejected`;
export const QUARANTINE_FOLDER = `${LOCK_FOLDER}/quarantine`;
export const LOCK_LOG_PATH = `${LOCK_FOLDER}/log.jsonl`;
/** The Lock_File mutex. */
export const LOCK_FILE_PATH = `${LOCK_FOLDER}/hooks.lock`;

/** The four files of the Lock_State (design, "Lock_State"). */
export const PENDING_NOTICE_PATH = `${LOCK_FOLDER}/pending-notice.json`;
export const BLOCKED_PATH = `${LOCK_FOLDER}/blocked.json`;
export const ADOPTION_PENDING_PATH = `${LOCK_FOLDER}/adoption-pending.json`;
export const LAUNCHER_CURSOR_PATH = `${LOCK_FOLDER}/launcher-cursor.json`;

const TEST_SCRIPT_SUFFIX = "/package.json#scripts.test";

/** The synthetic Manifest key of the `scripts.test` value of a Lock_Project (Requirement 1.4). */
export const testScriptKey = (projectPath: string): string => `${projectPath}${TEST_SCRIPT_SUFFIX}`;

export const isTestScriptKey = (key: string): boolean => key.endsWith(TEST_SCRIPT_SUFFIX);

/** The path of the `package.json` whose `scripts.test` value a synthetic key names. */
export const packageJsonOfKey = (key: string): string =>
  `${key.slice(0, -TEST_SCRIPT_SUFFIX.length)}/package.json`;
