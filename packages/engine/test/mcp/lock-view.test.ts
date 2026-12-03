import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readLockView } from "../../src/mcp/lock-view.js";
import { createMcpDecoy, DECOY_TEST, type McpDecoy } from "../helpers/mcp-decoy.js";

let decoy: McpDecoy | undefined;
afterEach(() => decoy?.remove());

const snapshot = (root: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${prefix}${entry.name}`;
      if (entry.isDirectory()) walk(join(dir, entry.name), `${path}/`);
      else out[path] = readFileSync(join(dir, entry.name), "utf8");
    }
  };
  walk(root, "");
  return out;
};

describe("readLockView", () => {
  it("10.5 no Lock_Config gives a view with no locked file", () => {
    decoy = createMcpDecoy();
    expect(readLockView(decoy.root, decoy.project)).toEqual({ on: false });
  });

  it("10.5 a missing or broken Manifest gives a view with no locked file", () => {
    decoy = createMcpDecoy({ lock: true });
    writeFileSync(join(decoy.root, "trickortest.manifest.json"), "{ not json");
    expect(readLockView(decoy.root, decoy.project)).toEqual({ on: false });
    rmSync(join(decoy.root, "trickortest.manifest.json"));
    expect(readLockView(decoy.root, decoy.project)).toEqual({ on: false });
  });

  it("10.1 the locked paths are relative to the Target_Project; nothing differs in a clean decoy", () => {
    decoy = createMcpDecoy({ lock: true });
    const view = readLockView(decoy.root, decoy.project);
    expect(view).toEqual({
      on: true,
      locked: new Set(["package.json#scripts.test", "test/a.test.ts"]),
      changed: [],
    });
  });

  it("10.2 a changed locked test, a missing one and a changed scripts.test are listed, sorted", () => {
    decoy = createMcpDecoy({ lock: true });
    decoy.write("test/a.test.ts", `${DECOY_TEST}// weakened\n`);
    expect(readLockView(decoy.root, decoy.project)).toMatchObject({ changed: ["test/a.test.ts"] });
    rmSync(join(decoy.project, "test/a.test.ts"));
    decoy.write(
      "package.json",
      `${JSON.stringify({ name: "decoy-app", type: "module", scripts: { test: "vitest run --passWithNoTests" } })}\n`,
    );
    expect(readLockView(decoy.root, decoy.project)).toMatchObject({
      changed: ["package.json#scripts.test", "test/a.test.ts"],
    });
  });

  it("10.1 a Free_File (a new test that the Manifest does not list) is not listed", () => {
    decoy = createMcpDecoy({ lock: true });
    decoy.write("test/guard-1.2.test.ts", "export {};\n");
    expect(readLockView(decoy.root, decoy.project)).toMatchObject({ changed: [] });
  });

  it("10.4 reading the view changes no file and creates nothing under .trickortest/lock", () => {
    decoy = createMcpDecoy({ lock: true });
    decoy.write("test/a.test.ts", "changed\n");
    const before = snapshot(decoy.root);
    readLockView(decoy.root, decoy.project);
    expect(snapshot(decoy.root)).toEqual(before);
    expect(existsSync(join(decoy.root, ".trickortest"))).toBe(false);
  });

  it("10.5 a Target_Project outside the Lock_Root has no locked file", () => {
    decoy = createMcpDecoy({ lock: true });
    expect(readLockView(decoy.root, "/srv/other-project")).toEqual({ on: false });
  });
});
