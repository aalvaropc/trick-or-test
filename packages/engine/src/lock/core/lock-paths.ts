// The fixed paths of the Lock, relative to the Lock_Root (agent-guard glossary).

export const LOCK_CONFIG_PATH = "trickortest.lock.json";
export const MANIFEST_PATH = "trickortest.manifest.json";
/** The Locked_Folder. */
export const LOCKED_FOLDER = ".kiro/hooks";
export const SCRATCH_FOLDER = ".trickortest";
/** The folder that holds the Manifest_Copy, the Store and the rest of the lock's own files. */
export const LOCK_FOLDER = ".trickortest/lock";

const TEST_SCRIPT_SUFFIX = "/package.json#scripts.test";

/** The synthetic Manifest key of the `scripts.test` value of a Lock_Project (Requirement 1.4). */
export const testScriptKey = (projectPath: string): string => `${projectPath}${TEST_SCRIPT_SUFFIX}`;

export const isTestScriptKey = (key: string): boolean => key.endsWith(TEST_SCRIPT_SUFFIX);

/** The path of the `package.json` whose `scripts.test` value a synthetic key names. */
export const packageJsonOfKey = (key: string): string =>
  `${key.slice(0, -TEST_SCRIPT_SUFFIX.length)}/package.json`;
