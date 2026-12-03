// The one resolver of Layers 1 and 2 (agent-guard design, "Symlink handling"). It joins a raw
// string to a base, resolves the deepest ancestor that exists through symbolic links, and
// appends the names below it, so a file that does not exist yet resolves under its real folder.
import { realpathSync } from "node:fs";
import { isAbsolutePath, joinPath, normalizePath } from "../core/posix-path.js";

export type Resolved = { readonly ok: true; readonly path: string } | { readonly ok: false };

const errorCode = (error: unknown): string | undefined =>
  (error as { readonly code?: string } | undefined)?.code;

/**
 * The path of `raw`, relative strings joined to `base`, resolved through symbolic links
 * (Requirement 1.7, 4.5). A failure other than "does not exist", such as `ELOOP` or `EACCES`,
 * gives `{ ok: false }`: the path cannot be resolved (Requirement 4.12).
 */
export const resolvePath = (raw: string, base: string): Resolved => {
  const full = joinPath(base, raw);
  if (!isAbsolutePath(full)) return { ok: false };
  const rest: string[] = [];
  let current = full;
  for (;;) {
    try {
      const real = realpathSync.native(current);
      return { ok: true, path: rest.length === 0 ? real : joinPath(real, rest.join("/")) };
    } catch (error) {
      const code = errorCode(error);
      if ((code !== "ENOENT" && code !== "ENOTDIR") || current === "/") return { ok: false };
      const cut = current.lastIndexOf("/");
      rest.unshift(current.slice(cut + 1));
      current = cut === 0 ? "/" : current.slice(0, cut);
    }
  }
};

/** An absolute path resolved through symbolic links, or `null` when it cannot be (4.12). */
export const resolvedOrNull = (path: string): string | null => {
  const result = resolvePath(path, "/");
  return result.ok ? result.path : null;
};

/** The Lock_Root: the cwd resolved through symbolic links (design, "Symlink handling"). */
export const resolveLockRoot = (cwd: string): string => {
  try {
    return realpathSync.native(cwd);
  } catch {
    return normalizePath(cwd);
  }
};
