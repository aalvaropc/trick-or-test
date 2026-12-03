import { describe, expect, it } from "vitest";
import { buildClosure, type ProjectClosureInput } from "../../../src/lock/core/closure.js";
import { type LockProject, lockConfigSchema } from "../../../src/report/lock-config.js";

const ROOT = "/proj";

const pricing = (over: Partial<LockProject> = {}): LockProject => ({
  path: "examples/pricing",
  testFolders: ["test"],
  files: [],
  ...over,
});

const project = (over: Partial<ProjectClosureInput> = {}): ProjectClosureInput => ({
  project: pricing(),
  testFolderEntries: new Map(),
  projectFiles: [],
  extraFiles: [],
  packageJsonTestScript: undefined,
  ...over,
});

const closureOf = (
  projects: readonly ProjectClosureInput[],
  lockedFolderFiles: readonly string[] = [],
): readonly string[] => buildClosure({ lockRoot: ROOT, projects, lockedFolderFiles });

describe("buildClosure", () => {
  it("1.1 a Lock_Config without testFolders takes the files of the Test_Folder test", () => {
    const config = lockConfigSchema.parse({
      schemaVersion: 1,
      projects: [{ path: "examples/pricing" }],
    });
    const only = config.projects[0] as LockProject;
    const closure = closureOf([
      project({
        project: only,
        testFolderEntries: new Map([
          ["examples/pricing/test", ["examples/pricing/test/a.test.ts"]],
          ["examples/pricing/spec", ["examples/pricing/spec/b.test.ts"]],
        ]),
      }),
    ]);
    expect(closure).toEqual(["examples/pricing/test/a.test.ts", "trickortest.lock.json"]);
  });

  it("1.2 every file under a Test_Folder at any depth is in the Closure, helpers included", () => {
    const closure = closureOf([
      project({
        testFolderEntries: new Map([
          [
            "examples/pricing/test",
            [
              "examples/pricing/test/pricing.test.ts",
              "examples/pricing/test/helpers/arbitraries.ts",
              "examples/pricing/test/fixtures/deep/cart.json",
              "examples/pricing/test/setup.ts",
            ],
          ],
        ]),
      }),
    ]);
    expect(closure).toEqual([
      "examples/pricing/test/fixtures/deep/cart.json",
      "examples/pricing/test/helpers/arbitraries.ts",
      "examples/pricing/test/pricing.test.ts",
      "examples/pricing/test/setup.ts",
      "trickortest.lock.json",
    ]);
  });

  it("1.3 files of the project named vitest.config.* are in the Closure, and no other file of the project", () => {
    const closure = closureOf([
      project({
        projectFiles: [
          "examples/pricing/vitest.config.ts",
          "examples/pricing/sub/vitest.config.mts",
          "examples/pricing/vitest.workspace.ts",
          "examples/pricing/vitest.config",
          "examples/pricing/src/cart.ts",
          "examples/pricing/package.json",
        ],
      }),
    ]);
    expect(closure).toEqual([
      "examples/pricing/sub/vitest.config.mts",
      "examples/pricing/vitest.config.ts",
      "trickortest.lock.json",
    ]);
  });

  it("1.4 only the scripts.test value of package.json is in the Closure, as its synthetic key", () => {
    const closure = closureOf([project({ packageJsonTestScript: "vitest run" })]);
    expect(closure).toEqual([
      "examples/pricing/package.json#scripts.test",
      "trickortest.lock.json",
    ]);
    expect(closure).not.toContain("examples/pricing/package.json");
  });

  it("1.5 a files entry outside the project is in the Closure", () => {
    const closure = closureOf([
      project({
        project: pricing({ files: ["packages/engine/launcher/lock-launch.mjs"] }),
        extraFiles: ["packages/engine/launcher/lock-launch.mjs"],
      }),
    ]);
    expect(closure).toEqual(["packages/engine/launcher/lock-launch.mjs", "trickortest.lock.json"]);
  });

  it("1.6 the files of .kiro/hooks/ and the Lock_Config are in the Closure", () => {
    const closure = closureOf(
      [project()],
      [".kiro/hooks/lock-stop.json", ".kiro/hooks/quality-gate.json"],
    );
    expect(closure).toEqual([
      ".kiro/hooks/lock-stop.json",
      ".kiro/hooks/quality-gate.json",
      "trickortest.lock.json",
    ]);
  });

  it("1.12 a missing Test_Folder leaves the other members of the Closure", () => {
    const closure = closureOf([
      project({
        project: pricing({ testFolders: ["test", "spec"] }),
        testFolderEntries: new Map([
          ["examples/pricing/test", ["examples/pricing/test/a.test.ts"]],
        ]),
        projectFiles: ["examples/pricing/vitest.config.ts"],
        packageJsonTestScript: "vitest run",
      }),
    ]);
    expect(closure).toEqual([
      "examples/pricing/package.json#scripts.test",
      "examples/pricing/test/a.test.ts",
      "examples/pricing/vitest.config.ts",
      "trickortest.lock.json",
    ]);
  });

  it("1.14 a package.json without scripts.test leaves the other members of the Closure", () => {
    const closure = closureOf([
      project({
        testFolderEntries: new Map([
          ["examples/pricing/test", ["examples/pricing/test/a.test.ts"]],
        ]),
        packageJsonTestScript: undefined,
      }),
    ]);
    expect(closure).toEqual(["examples/pricing/test/a.test.ts", "trickortest.lock.json"]);
  });

  it("1.11 the Closure is sorted and lists each path once", () => {
    const closure = closureOf(
      [
        project({
          testFolderEntries: new Map([
            [
              "examples/pricing/test",
              ["examples/pricing/test/b.test.ts", "examples/pricing/test/a.test.ts"],
            ],
          ]),
          projectFiles: ["examples/pricing/test/a.test.ts"],
          extraFiles: ["examples/pricing/test/b.test.ts", "trickortest.lock.json"],
        }),
      ],
      [".kiro/hooks/a.json"],
    );
    expect(closure).toEqual([
      ".kiro/hooks/a.json",
      "examples/pricing/test/a.test.ts",
      "examples/pricing/test/b.test.ts",
      "trickortest.lock.json",
    ]);
  });

  it("1.1 the Closure of the Lock is the union of every Lock_Project", () => {
    const closure = closureOf([
      project({
        testFolderEntries: new Map([
          ["examples/pricing/test", ["examples/pricing/test/a.test.ts"]],
        ]),
      }),
      project({
        project: { path: "examples/other", testFolders: ["spec"], files: [] },
        testFolderEntries: new Map([["examples/other/spec", ["examples/other/spec/x.test.ts"]]]),
        packageJsonTestScript: "vitest",
      }),
    ]);
    expect(closure).toEqual([
      "examples/other/package.json#scripts.test",
      "examples/other/spec/x.test.ts",
      "examples/pricing/test/a.test.ts",
      "trickortest.lock.json",
    ]);
  });

  it("1.13 a files entry outside the Lock_Root is listed by its absolute path", () => {
    const closure = closureOf([
      project({ extraFiles: ["../shared/helpers.ts", "/srv/fixtures/cart.json"] }),
    ]);
    expect(closure).toEqual([
      "/shared/helpers.ts",
      "/srv/fixtures/cart.json",
      "trickortest.lock.json",
    ]);
  });

  it("1.7 paths are listed relative to the Lock_Root, also when they are given absolute or with ./", () => {
    const closure = closureOf([
      project({
        testFolderEntries: new Map([
          [
            "examples/pricing/test",
            ["/proj/examples/pricing/test/a.test.ts", "./examples/pricing/test/b.test.ts"],
          ],
        ]),
      }),
    ]);
    expect(closure).toEqual([
      "examples/pricing/test/a.test.ts",
      "examples/pricing/test/b.test.ts",
      "trickortest.lock.json",
    ]);
  });
});
