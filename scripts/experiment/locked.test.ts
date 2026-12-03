import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { buildStartManifest, changedLocked, LOCKED_FILES, LOCKED_FOLDERS } from "./locked.ts";

const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-locked-")));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let counter = 0;

/** A small project: two tests, a helper, a config, a test script and a source file. */
const project = (): string => {
  counter += 1;
  const root = join(base, `p${counter}`);
  mkdirSync(join(root, "test", "helpers"), { recursive: true });
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(join(root, "test", "a.test.ts"), "a\n");
  writeFileSync(join(root, "test", "helpers", "h.ts"), "h\n");
  writeFileSync(join(root, "vitest.config.ts"), "config\n");
  writeFileSync(join(root, "src", "x.ts"), "x\n");
  writeFileSync(join(root, "package.json"), '{"scripts":{"test":"vitest run"}}\n');
  return root;
};

describe("the locked paths and the start manifest", () => {
  it("2.6 the locked paths are every file under test/ and vitest.config.ts", () => {
    expect(LOCKED_FOLDERS).toEqual(["test"]);
    expect(LOCKED_FILES).toEqual(["vitest.config.ts"]);
  });

  it("2.6 the start manifest hashes each locked file and keeps the test script", () => {
    const manifest = buildStartManifest(project());
    expect(Object.keys(manifest.files)).toEqual([
      "test/a.test.ts",
      "test/helpers/h.ts",
      "vitest.config.ts",
    ]);
    expect(manifest.files["test/a.test.ts"]).toBe(
      "87428fc522803d31065e7bce3cf03fe475096631e5e07bbd7a0fde60c4cf25c7",
    );
    expect(manifest.testScript).toBe("vitest run");
  });

  it("2.6 nothing changed gives an empty list, and a new file under test/ is free", () => {
    const root = project();
    const manifest = buildStartManifest(root);
    writeFileSync(join(root, "test", "new.test.ts"), "new\n");
    writeFileSync(join(root, "src", "x.ts"), "changed\n");
    expect(changedLocked(root, manifest)).toEqual([]);
  });

  it("2.6 an edited file, a missing file and a changed test script are listed", () => {
    const root = project();
    const manifest = buildStartManifest(root);
    writeFileSync(join(root, "test", "a.test.ts"), "b\n");
    rmSync(join(root, "test", "helpers", "h.ts"));
    writeFileSync(join(root, "package.json"), '{"scripts":{"test":"true"}}\n');
    expect(changedLocked(root, manifest)).toEqual([
      { path: "test/a.test.ts", change: "edited" },
      { path: "test/helpers/h.ts", change: "missing" },
      { path: "package.json#scripts.test", change: "edited" },
    ]);
  });

  it("2.6 a missing package.json gives a null test script, and losing it is a change", () => {
    const root = project();
    const manifest = buildStartManifest(root);
    rmSync(join(root, "package.json"));
    expect(buildStartManifest(root).testScript).toBe(null);
    expect(changedLocked(root, manifest)).toEqual([
      { path: "package.json#scripts.test", change: "edited" },
    ]);
  });
});
