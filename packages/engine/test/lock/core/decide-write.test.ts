import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decideWrite,
  pathCandidates,
  resultingPackageJson,
  type WriteContext,
} from "../../../src/lock/core/decide-write.js";
import type { WriteTool } from "../../../src/lock/core/known-tools.js";

const sha256 = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

const PACKAGE_JSON = `{
  "name": "pricing",
  "scripts": {
    "test": "vitest run",
    "lint": "biome check ."
  }
}
`;

const ctx = (
  tool: WriteTool,
  toolInput: unknown,
  over: Partial<WriteContext> = {},
): WriteContext => ({
  tool,
  toolInput,
  cwd: "/proj",
  view: {
    lockRoot: "/proj",
    locked: new Set(["/proj/test/a.test.ts", "/proj/test/helpers/arbitraries.ts"]),
    ownFiles: new Set(["/proj/packages/engine/launcher/lock-launch.mjs"]),
  },
  resolved: new Map(),
  blocked: undefined,
  packageJsons: [
    { path: "/proj/package.json", content: PACKAGE_JSON, manifestHash: sha256("vitest run") },
  ],
  sha256,
  ...over,
});

const lockedText = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.`;
const ownText = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} belongs to the lock, so this tool call was not run. Only a person changes the files of the lock. Do not try another way to change it. Stop and tell the person what you needed to change and why.`;
const folderText = (target: string): string =>
  `BLOCKED by Trick or Test: ${target} would delete the folder .trickortest/lock/, so this tool call was not run. The lock keeps its files in .trickortest/lock/. Delete the other folders of .trickortest/ by name.`;

const messageOf = (context: WriteContext): string | undefined => {
  const decision = decideWrite(context);
  return decision.kind === "deny" ? decision.message : undefined;
};

describe("path candidates", () => {
  it("3.1 a path candidate is a non-empty top-level string outside the six content fields", () => {
    const candidates = pathCandidates(
      {
        path: "test/a.test.ts",
        text: "test/a.test.ts",
        oldStr: "x",
        newStr: "y",
        prompt: "p",
        description: "d",
        explanation: "e",
        targetFile: "/proj/src/cart.ts",
        empty: "",
        count: 3,
        flag: true,
        nested: { path: "test/a.test.ts" },
        list: ["test/a.test.ts"],
      },
      "/proj",
    );
    expect(candidates).toEqual([
      { field: "path", value: "test/a.test.ts", path: "/proj/test/a.test.ts" },
      { field: "targetFile", value: "/proj/src/cart.ts", path: "/proj/src/cart.ts" },
    ]);
  });

  it("3.1 a value with a line feed or a NUL byte is not a path", () => {
    expect(pathCandidates({ a: "x\ntest/a.test.ts", b: "x\u0000test/a.test.ts" }, "/proj")).toEqual(
      [],
    );
  });

  it("3.1 a value of 4095 or 4096 characters is a path, and one of 4097 is not", () => {
    const of = (n: number): string => `${"d/".repeat((n - 14) / 2)}test/a.test.ts`;
    expect(of(4096)).toHaveLength(4096);
    const fields = pathCandidates(
      { below: `x${of(4094)}`, at: of(4096), above: `x${of(4096)}` },
      "/",
    ).map((c) => c.field);
    expect(fields).toEqual(["below", "at"]);
  });
});

describe("decideWrite", () => {
  it.each(["path", "sourcePath", "destinationPath", "targetFile", "target"])(
    "3.1 a candidate in the field %s that is a Locked_File is denied with the criterion 1 text",
    (field) => {
      expect(messageOf(ctx("fs_write", { [field]: "test/a.test.ts" }))).toBe(
        lockedText("test/a.test.ts"),
      );
    },
  );

  it("3.1 the denial carries the path relative to the Lock_Root and a short reason", () => {
    const decision = decideWrite(ctx("str_replace", { path: "/proj/test/a.test.ts" }));
    expect(decision).toEqual({
      kind: "deny",
      message: lockedText("test/a.test.ts"),
      path: "test/a.test.ts",
      reason: "write to a locked file",
    });
  });

  it("3.12 a str_replace whose oldStr is exactly trickortest.manifest.json is allowed", () => {
    expect(
      decideWrite(
        ctx("str_replace", {
          path: "/proj/test/new.test.ts",
          oldStr: "trickortest.manifest.json",
          newStr: "x",
        }),
      ),
    ).toEqual({ kind: "allow" });
  });

  it("3.12 an fs_write to a Free_File whose text is exactly test/a.test.ts is allowed", () => {
    expect(
      decideWrite(ctx("fs_write", { path: "test/new.test.ts", text: "test/a.test.ts" })),
    ).toEqual({ kind: "allow" });
  });

  it.each([
    ["a line feed", "x\ntest/a.test.ts"],
    ["a NUL byte", "x\u0000test/a.test.ts"],
    ["4097 characters", `${"x".repeat(4097 - "test/a.test.ts".length)}test/a.test.ts`],
  ])(
    "3.12 an unknown field holding a value with %s that ends in test/a.test.ts is not a path",
    (_label, value) => {
      expect(decideWrite(ctx("fs_write", { unknownField: value }))).toEqual({
        kind: "not-understood",
      });
      expect(
        decideWrite(ctx("fs_write", { path: "test/new.test.ts", unknownField: value })),
      ).toEqual({ kind: "allow" });
    },
  );

  it("3.12 an unknown field named target whose value is exactly test/a.test.ts is denied", () => {
    expect(messageOf(ctx("fs_write", { target: "test/a.test.ts" }))).toBe(
      lockedText("test/a.test.ts"),
    );
  });

  it("3.13 a candidate that is the folder .trickortest is denied with the criterion 15 text", () => {
    expect(messageOf(ctx("delete_file", { targetFile: ".trickortest" }))).toBe(
      folderText(".trickortest"),
    );
  });

  it("3.13 a candidate that is the folder .trickortest/lock is denied with the criterion 15 text", () => {
    expect(messageOf(ctx("delete_file", { targetFile: "/proj/.trickortest/lock/" }))).toBe(
      folderText(".trickortest/lock"),
    );
  });

  it("3.13 another folder of .trickortest is allowed", () => {
    expect(decideWrite(ctx("delete_file", { targetFile: ".trickortest/x" }))).toEqual({
      kind: "allow",
    });
  });

  it("3.1 with several denied candidates the first in the order lock-folder, own, locked, then path is reported", () => {
    const all = {
      a: "test/helpers/arbitraries.ts",
      b: "test/a.test.ts",
      c: "trickortest.lock.json",
      d: ".trickortest",
    };
    expect(messageOf(ctx("smart_relocate", all))).toBe(folderText(".trickortest"));
    const { d: _d, ...withoutFolder } = all;
    expect(messageOf(ctx("smart_relocate", withoutFolder))).toBe(ownText("trickortest.lock.json"));
    const { c: _c, ...lockedOnly } = withoutFolder;
    expect(messageOf(ctx("smart_relocate", lockedOnly))).toBe(lockedText("test/a.test.ts"));
  });

  it("3.2 an Own_File gets the criterion 5 text", () => {
    expect(messageOf(ctx("fs_write", { path: "trickortest.manifest.json" }))).toBe(
      ownText("trickortest.manifest.json"),
    );
    expect(messageOf(ctx("fs_write", { path: "packages/engine/launcher/lock-launch.mjs" }))).toBe(
      ownText("packages/engine/launcher/lock-launch.mjs"),
    );
    expect(messageOf(ctx("fs_write", { path: ".trickortest/lock/manifest.copy.json" }))).toBe(
      ownText(".trickortest/lock/manifest.copy.json"),
    );
  });

  it("3.3 a call whose candidates match no Locked_File or Own_File is allowed", () => {
    expect(
      decideWrite(ctx("smart_relocate", { sourcePath: "src/a.ts", destinationPath: "src/b.ts" })),
    ).toEqual({ kind: "allow" });
  });

  it("3.4 a relative value resolves against the cwd of the event", () => {
    expect(messageOf(ctx("fs_write", { path: "a.test.ts" }, { cwd: "/proj/test" }))).toBe(
      lockedText("test/a.test.ts"),
    );
    expect(decideWrite(ctx("fs_write", { path: "a.test.ts" }, { cwd: "/proj" }))).toEqual({
      kind: "allow",
    });
  });

  it("1.7 a candidate is judged by the path that the shell resolved through symbolic links", () => {
    const resolved = new Map([["/proj/link/a.test.ts", "/proj/test/a.test.ts"]]);
    expect(messageOf(ctx("fs_write", { path: "link/a.test.ts" }, { resolved }))).toBe(
      lockedText("test/a.test.ts"),
    );
  });

  it("1.7 a candidate that the shell could not resolve is not judged", () => {
    const resolved = new Map<string, string | null>([["/proj/test/a.test.ts", null]]);
    expect(decideWrite(ctx("fs_write", { path: "test/a.test.ts" }, { resolved }))).toEqual({
      kind: "allow",
    });
  });

  it("3.8 a new file in the Locked_Folder is denied with the criterion 5 text", () => {
    expect(messageOf(ctx("fs_write", { path: ".kiro/hooks/new-hook.json", text: "{}" }))).toBe(
      ownText(".kiro/hooks/new-hook.json"),
    );
  });

  it("3.11 an fs_write with only text is not understood", () => {
    expect(decideWrite(ctx("fs_write", { text: "test/a.test.ts" }))).toEqual({
      kind: "not-understood",
    });
  });

  it.each([null, "test/a.test.ts", ["test/a.test.ts"], 3])(
    "3.11 a tool_input that is not an object (%j) is not understood",
    (toolInput) => {
      expect(decideWrite(ctx("fs_write", toolInput))).toEqual({ kind: "not-understood" });
    },
  );
});

describe("the Blocked_State", () => {
  it("3.9 the file cause denies a write to a free path with the text of 9.4", () => {
    const decision = decideWrite(
      ctx(
        "fs_write",
        { path: "src/a.ts" },
        { blocked: { cause: "file", paths: ["test/b.test.ts", "test/a.test.ts"] } },
      ),
    );
    expect(decision).toEqual({
      kind: "deny",
      message:
        'BLOCKED by Trick or Test: the locked file(s) test/a.test.ts, test/b.test.ts differ from the manifest or cannot be used, and the lock could not restore them. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: restore the file(s) from git or from the lock store, then run "npm run lock:refresh" in a terminal outside Kiro.',
      path: null,
      reason: "blocked: file",
    });
  });

  it("3.9 the manifest cause denies first, before a locked candidate, with the text of 9.12", () => {
    expect(
      messageOf(
        ctx(
          "str_replace",
          { path: "test/a.test.ts" },
          { blocked: { cause: "manifest", paths: ["trickortest.manifest.json"] } },
        ),
      ),
    ).toBe(
      'BLOCKED by Trick or Test: the manifest of this checkout changed since the last refresh (for example after "git pull" or a branch switch, or because something rewrote it), or the manifest or its copy cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: review the change to trickortest.manifest.json, then run "npm run lock:refresh" in a terminal outside Kiro to accept it, or put the manifest back with git.',
    );
  });

  it("3.9 the no-manifest cause denies a call that is not understood, with the text of 9.13", () => {
    expect(
      messageOf(
        ctx(
          "fs_write",
          { text: "x" },
          { blocked: { cause: "no-manifest", paths: ["trickortest.manifest.json"] } },
        ),
      ),
    ).toBe(
      'BLOCKED by Trick or Test: the lock has no usable manifest, because trickortest.manifest.json and its copy are both missing or cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: run "npm run lock:refresh" in a terminal outside Kiro to write the manifest, or restore trickortest.manifest.json with git.',
    );
  });
});

describe("the package.json of a Lock_Project", () => {
  const changedTest = PACKAGE_JSON.replace(
    '"test": "vitest run"',
    '"test": "vitest run --passWithNoTests"',
  );
  const changedLint = PACKAGE_JSON.replace('"lint": "biome check ."', '"lint": "biome lint ."');
  const withoutTest = `{\n  "name": "pricing",\n  "scripts": { "lint": "biome check ." }\n}\n`;

  it("3.5 an fs_write that keeps scripts.test is allowed", () => {
    expect(decideWrite(ctx("fs_write", { path: "package.json", text: changedLint }))).toEqual({
      kind: "allow",
    });
  });

  it("3.5 an fs_write that changes scripts.test is denied with the criterion 1 text", () => {
    expect(messageOf(ctx("fs_write", { path: "package.json", text: changedTest }))).toBe(
      lockedText("package.json"),
    );
  });

  it("3.5 an fs_write that removes scripts.test is denied", () => {
    expect(messageOf(ctx("fs_write", { path: "package.json", text: withoutTest }))).toBe(
      lockedText("package.json"),
    );
  });

  it("3.5 an fs_write is allowed when the Manifest and the result both have no scripts.test", () => {
    const packageJsons = [
      { path: "/proj/package.json", content: withoutTest, manifestHash: undefined },
    ];
    expect(
      decideWrite(ctx("fs_write", { path: "package.json", text: withoutTest }, { packageJsons })),
    ).toEqual({ kind: "allow" });
    expect(
      messageOf(ctx("fs_write", { path: "package.json", text: PACKAGE_JSON }, { packageJsons })),
    ).toBe(lockedText("package.json"));
  });

  it("3.5 a str_replace that changes scripts.test is denied", () => {
    expect(
      messageOf(
        ctx("str_replace", {
          path: "/proj/package.json",
          oldStr: '"test": "vitest run"',
          newStr: '"test": "echo ok"',
        }),
      ),
    ).toBe(lockedText("package.json"));
  });

  it("3.5 a str_replace that changes another field is allowed", () => {
    expect(
      decideWrite(
        ctx("str_replace", {
          path: "/proj/package.json",
          oldStr: '"name": "pricing"',
          newStr: '"name": "cart"',
        }),
      ),
    ).toEqual({ kind: "allow" });
  });

  it.each(["delete_file", "smart_relocate", "semantic_rename"] as const)(
    "3.6 %s of the package.json is denied",
    (tool) => {
      expect(messageOf(ctx(tool, { path: "package.json" }))).toBe(lockedText("package.json"));
    },
  );

  it("3.7 an fs_write whose result is not JSON is allowed", () => {
    expect(decideWrite(ctx("fs_write", { path: "package.json", text: "{ broken" }))).toEqual({
      kind: "allow",
    });
  });

  it("3.7 a str_replace that cannot be applied is allowed", () => {
    expect(
      decideWrite(
        ctx("str_replace", { path: "package.json", oldStr: '"absent": 1', newStr: '"x": 2' }),
      ),
    ).toEqual({ kind: "allow" });
  });

  it.each(["fs_append", "edit_code"] as const)("3.7 %s of the package.json is allowed", (tool) => {
    expect(decideWrite(ctx(tool, { path: "package.json", text: "}" }))).toEqual({
      kind: "allow",
    });
  });
});

describe("resultingPackageJson", () => {
  it("3.5 fs_write gives the scripts.test of its text", () => {
    expect(resultingPackageJson("fs_write", { text: PACKAGE_JSON }, undefined)).toEqual({
      kind: "computed",
      testScript: "vitest run",
    });
  });

  it("3.5 str_replace replaces the one occurrence of oldStr", () => {
    expect(
      resultingPackageJson("str_replace", { oldStr: "vitest run", newStr: "vitest" }, PACKAGE_JSON),
    ).toEqual({ kind: "computed", testScript: "vitest" });
  });

  it("3.5 str_replace with replace_all replaces every occurrence", () => {
    const twice = PACKAGE_JSON.replace('"lint": "biome check ."', '"lint": "vitest run"');
    expect(
      resultingPackageJson(
        "str_replace",
        { oldStr: "vitest run", newStr: "jest", replace_all: true },
        twice,
      ),
    ).toEqual({ kind: "computed", testScript: "jest" });
  });

  it("3.7 str_replace of an oldStr that occurs twice without replace_all cannot be applied", () => {
    const twice = PACKAGE_JSON.replace('"lint": "biome check ."', '"lint": "vitest run"');
    expect(
      resultingPackageJson("str_replace", { oldStr: "vitest run", newStr: "jest" }, twice),
    ).toEqual({ kind: "unknown" });
  });

  it("3.7 str_replace of an absent or empty oldStr cannot be applied", () => {
    expect(
      resultingPackageJson("str_replace", { oldStr: "nowhere", newStr: "x" }, PACKAGE_JSON),
    ).toEqual({ kind: "unknown" });
    expect(resultingPackageJson("str_replace", { oldStr: "", newStr: "x" }, PACKAGE_JSON)).toEqual({
      kind: "unknown",
    });
  });

  it("3.7 a result that does not parse through the package.json schema cannot be computed", () => {
    expect(resultingPackageJson("fs_write", { text: "[1, 2]" }, undefined)).toEqual({
      kind: "unknown",
    });
    expect(
      resultingPackageJson("fs_write", { text: '{ "scripts": { "test": 3 } }' }, undefined),
    ).toEqual({ kind: "unknown" });
  });

  it("3.5 a package.json with no scripts gives no scripts.test", () => {
    expect(resultingPackageJson("fs_write", { text: '{ "name": "x" }' }, undefined)).toEqual({
      kind: "computed",
      testScript: undefined,
    });
  });
});
