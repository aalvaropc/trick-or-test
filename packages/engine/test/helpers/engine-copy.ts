// The engine copy of Vector 30 (agent-guard Requirement 14.18): the Launcher and the built files
// of the real repository copied into `<tmp>/engine-copy/`, outside the Decoy_Project, with a
// link to the real `node_modules` so that `zod` resolves. The Vector changes this copy, never
// the real repository.
import { cpSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ENGINE = fileURLToPath(new URL("../../", import.meta.url));
const REPO_NODE_MODULES = fileURLToPath(new URL("../../../../node_modules", import.meta.url));

export interface EngineCopy {
  /** The folder of the copy. */
  readonly folder: string;
  /** The Launcher of the copy, as an absolute path. */
  readonly launcher: string;
  /** The built `lock-pre-write` of the copy, as an absolute path. */
  readonly preWrite: string;
}

/** Copies `launcher/` and `dist/` of the engine into `<tmp>/engine-copy/`. */
export const makeEngineCopy = (tmp: string): EngineCopy => {
  const folder = join(tmp, "engine-copy");
  cpSync(join(ENGINE, "launcher"), join(folder, "launcher"), { recursive: true });
  cpSync(join(ENGINE, "dist"), join(folder, "dist"), { recursive: true });
  // The built files are ES modules, as the engine's package.json declares.
  writeFileSync(join(folder, "package.json"), `${JSON.stringify({ type: "module" })}\n`);
  symlinkSync(REPO_NODE_MODULES, join(folder, "node_modules"), "dir");
  return {
    folder,
    launcher: join(folder, "launcher", "lock-launch.mjs"),
    preWrite: join(folder, "dist", "hooks", "lock-pre-write.js"),
  };
};

/** An Entry_Point that reads nothing, prints nothing and allows every call. */
export const ALLOW_EVERYTHING = "process.exitCode = 0;\n";
