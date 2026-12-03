// POSIX path arithmetic on strings, for the Lock_Core, which imports no `node:` module. These
// functions never touch the file system: symbolic links are resolved by the Hook_Shell.

export const isAbsolutePath = (path: string): boolean => path.startsWith("/");

/** Collapses repeated slashes, `.` and `..`, and drops a trailing slash. `""` becomes `"."`. */
export const normalizePath = (path: string): string => {
  const absolute = isAbsolutePath(path);
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (parts.length > 0 && parts[parts.length - 1] !== "..") parts.pop();
      else if (!absolute) parts.push("..");
      continue;
    }
    parts.push(part);
  }
  if (absolute) return `/${parts.join("/")}`;
  return parts.length === 0 ? "." : parts.join("/");
};

/** `path` when it is absolute, otherwise `path` under `base`, normalised. */
export const joinPath = (base: string, path: string): string =>
  normalizePath(isAbsolutePath(path) ? path : `${base}/${path}`);

/** True when `path` is `dir` or lies below it. Both are normalised absolute paths. */
export const isAtOrUnder = (path: string, dir: string): boolean =>
  path === dir || path.startsWith(dir === "/" ? "/" : `${dir}/`);

/** True when `path` lies strictly below `dir`. */
export const isUnder = (path: string, dir: string): boolean =>
  path !== dir && isAtOrUnder(path, dir);

/** The last name of a path. */
export const baseName = (path: string): string => {
  const normal = normalizePath(path);
  return normal.slice(normal.lastIndexOf("/") + 1);
};
