// Temporary folders for the tests of the Lock: created under os.tmpdir() and resolved through
// symbolic links (on macOS the temporary folder is a link), never inside the repository.
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A new empty folder under the temporary folder of the system, as a resolved absolute path. */
export const makeTempDir = (prefix: string): string =>
  realpathSync.native(mkdtempSync(join(tmpdir(), `${prefix}-`)));

/** Removes a folder made by `makeTempDir`, whatever it holds. */
export const removeTempDir = (dir: string): void => {
  rmSync(dir, { recursive: true, force: true });
};
