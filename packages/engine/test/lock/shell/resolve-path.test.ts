import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { reportPath } from "../../../src/lock/core/path-category.js";
import { resolveLockRoot, resolvePath } from "../../../src/lock/shell/resolve-path.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

let root: string;
let outside: string;

beforeEach(() => {
  root = makeTempDir("lock-resolve");
  outside = makeTempDir("lock-outside");
  mkdirSync(join(root, "test"));
  writeFileSync(join(root, "test", "a.test.ts"), "a");
  symlinkSync(join(root, "test"), join(root, "link"));
  symlinkSync("loop", join(root, "loop"));
  symlinkSync(outside, join(root, "out"));
});

afterEach(() => {
  removeTempDir(root);
  removeTempDir(outside);
});

describe("resolvePath", () => {
  it("4.5 a relative string is joined to the base and resolved", () => {
    expect(resolvePath("test/a.test.ts", root)).toEqual({
      ok: true,
      path: `${root}/test/a.test.ts`,
    });
  });

  it("4.5 an absolute string does not depend on the base", () => {
    expect(resolvePath(`${root}/test/a.test.ts`, "/srv/elsewhere")).toEqual({
      ok: true,
      path: `${root}/test/a.test.ts`,
    });
  });

  it("4.5 dot segments and repeated slashes are collapsed", () => {
    expect(resolvePath("test/../test/.//a.test.ts", root)).toEqual({
      ok: true,
      path: `${root}/test/a.test.ts`,
    });
  });

  it("1.7 a folder that is a link to test/ resolves to test/", () => {
    expect(resolvePath("link", root)).toEqual({ ok: true, path: `${root}/test` });
    expect(resolvePath("link/a.test.ts", root)).toEqual({
      ok: true,
      path: `${root}/test/a.test.ts`,
    });
  });

  it("1.7 a file that does not exist yet resolves under the real path of its deepest existing folder", () => {
    expect(resolvePath("link/new.test.ts", root)).toEqual({
      ok: true,
      path: `${root}/test/new.test.ts`,
    });
    expect(resolvePath("link/sub/deeper.test.ts", root)).toEqual({
      ok: true,
      path: `${root}/test/sub/deeper.test.ts`,
    });
  });

  it("4.12 a loop of links gives { ok: false }", () => {
    expect(resolvePath("loop", root)).toEqual({ ok: false });
    expect(resolvePath("loop/x.ts", root)).toEqual({ ok: false });
  });

  it("1.13 a path that resolves outside the Lock_Root is reported by its resolved absolute path", () => {
    const resolved = resolvePath("out/x.test.ts", root);
    expect(resolved).toEqual({ ok: true, path: `${outside}/x.test.ts` });
    if (resolved.ok) expect(reportPath(resolved.path, root)).toBe(`${outside}/x.test.ts`);
  });

  it("1.7 a path inside the Lock_Root is reported relative to it", () => {
    const resolved = resolvePath("link/a.test.ts", root);
    expect(resolved.ok).toBe(true);
    if (resolved.ok) expect(reportPath(resolved.path, root)).toBe("test/a.test.ts");
  });
});

describe("resolveLockRoot", () => {
  it("1.7 the Lock_Root is the cwd of the event resolved through symbolic links", () => {
    expect(resolveLockRoot(`${root}/link`)).toBe(`${root}/test`);
    expect(resolveLockRoot(root)).toBe(root);
  });
});
