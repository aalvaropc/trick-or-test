// Successor of the retired scripts/demo-after.test.ts. Same rules and cases; the run files come
// from a committed copy of the placeholder demo "after" in scripts/fixtures/, so the viewer's demo
// can hold the files of a real hunt without changing what these tests see.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { historyRecordSchema, mutationReportSchema, verdictSchema } from "trick-or-test/report";
import { afterAll, describe, expect, it } from "vitest";
import { checkHuntRunFiles, RUN_FILES, type Texts } from "./demo-after-core.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(ROOT, "scripts", "fixtures", "demo-after-placeholder");
const DEMO_AFTER = join(ROOT, "apps", "viewer", "public", "demo", "after");
const SCRIPT = join(ROOT, "scripts", "demo-after.ts");
const SCHEMAS = { mutationReportSchema, verdictSchema, historyRecordSchema };

/** The placeholder demo "after": a valid set of Run_Files of cart-pricing that holds 7.4. */
const placeholder = (): Texts =>
  Object.fromEntries(RUN_FILES.map((name) => [name, readFileSync(join(FIXTURE, name), "utf8")]));

/** The time of the last history line of the placeholder, read from the data. */
const lastHistoryTime = (): string => {
  const lines = (placeholder()["history.jsonl"] ?? "")
    .split("\n")
    .filter((line) => line.trim() !== "");
  return (JSON.parse(lines.at(-1) ?? "{}") as { time: string }).time;
};

const editJson = (text: string, change: (value: Record<string, unknown>) => void): string => {
  const value = JSON.parse(text) as Record<string, unknown>;
  change(value);
  return `${JSON.stringify(value, null, 2)}\n`;
};

describe("checkHuntRunFiles", () => {
  it("2.1 2.2 a valid set of cart-pricing whose verdict is the last history record passes, with the status of 7.4", () => {
    expect(checkHuntRunFiles(placeholder(), SCHEMAS)).toEqual({
      ok: true,
      survivorStatus: "Killed",
    });
  });

  it("2.3 a missing file is named", () => {
    const { "history.jsonl": _history, ...rest } = placeholder();
    expect(checkHuntRunFiles(rest, SCHEMAS)).toEqual({
      ok: false,
      file: "history.jsonl",
      reason: "the file is missing",
    });
  });

  it("2.1 2.3 a file that is not JSON or does not match its schema is named", () => {
    expect(checkHuntRunFiles({ ...placeholder(), "verdict.json": "{" }, SCHEMAS)).toMatchObject({
      ok: false,
      file: "verdict.json",
    });
    const report = editJson(placeholder()["mutation-report.json"] ?? "", (value) => {
      value.extra = true;
    });
    expect(
      checkHuntRunFiles({ ...placeholder(), "mutation-report.json": report }, SCHEMAS),
    ).toMatchObject({ ok: false, file: "mutation-report.json" });
    const history = `${placeholder()["history.jsonl"]}{"time":1}\n`;
    expect(checkHuntRunFiles({ ...placeholder(), "history.jsonl": history }, SCHEMAS)).toEqual({
      ok: false,
      file: "history.jsonl",
      reason: "line 3 does not match the history schema",
    });
  });

  it("2.2 a verdict of another spec is refused", () => {
    const verdict = editJson(placeholder()["verdict.json"] ?? "", (value) => {
      (value.metadata as Record<string, unknown>).specName = "another-spec";
    });
    expect(checkHuntRunFiles({ ...placeholder(), "verdict.json": verdict }, SCHEMAS)).toEqual({
      ok: false,
      file: "verdict.json",
      reason: "the spec is another-spec, not cart-pricing",
    });
  });

  it("2.2 a verdict that is not the last record of the history is refused", () => {
    const last = lastHistoryTime();
    const other = new Date(Date.parse(last) + 60 * 60 * 1000).toISOString();
    const verdict = editJson(placeholder()["verdict.json"] ?? "", (value) => {
      (value.metadata as Record<string, unknown>).timestamp = other;
    });
    expect(checkHuntRunFiles({ ...placeholder(), "verdict.json": verdict }, SCHEMAS)).toEqual({
      ok: false,
      file: "verdict.json",
      reason: `the verdict time ${other} is not the time of the last history line, ${last}`,
    });
  });

  it("2.2 a mutation report without the survivor 7.4 is refused", () => {
    const report = editJson(placeholder()["mutation-report.json"] ?? "", (value) => {
      for (const file of Object.values(
        value.files as Record<string, { mutants: { id: string }[] }>,
      )) {
        file.mutants = file.mutants.filter((m) => m.id !== "oath-7.4-negative-discount-allowed");
      }
    });
    expect(
      checkHuntRunFiles({ ...placeholder(), "mutation-report.json": report }, SCHEMAS),
    ).toEqual({
      ok: false,
      file: "mutation-report.json",
      reason: "the mutant oath-7.4-negative-discount-allowed is not in the report",
    });
  });
});

describe("the command demo-after.ts", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-demo-after-fixed-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  // Read only to prove, at the end, that no test wrote to the viewer's demo or to the fixture.
  const snapshot = (folder: string) =>
    Object.fromEntries(RUN_FILES.map((name) => [name, readFileSync(join(folder, name))]));
  const demoBefore = snapshot(DEMO_AFTER);
  const fixtureBefore = snapshot(FIXTURE);
  let counter = 0;
  const folders = () => {
    counter += 1;
    const from = join(base, `hunt-${counter}`);
    const to = join(base, `after-${counter}`);
    cpSync(FIXTURE, from, { recursive: true });
    mkdirSync(to);
    return { from, to };
  };
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

  it("2.4 copies the three files byte for byte to --to and prints the status of 7.4", () => {
    const { from, to } = folders();
    const result = run(from, "--to", to);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("oath-7.4-negative-discount-allowed: Killed");
    expect(readdirSync(to).sort()).toEqual([...RUN_FILES].sort());
    for (const name of RUN_FILES) {
      expect(readFileSync(join(to, name)).equals(readFileSync(join(from, name)))).toBe(true);
    }
  });

  it("2.5 --dry-run checks and writes nothing", () => {
    const { from, to } = folders();
    const result = run(from, "--to", to, "--dry-run");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("oath-7.4-negative-discount-allowed: Killed");
    expect(readdirSync(to)).toEqual([]);
  });

  it("2.3 a failing set prints the file and the reason, exits with 1 and writes nothing", () => {
    const { from, to } = folders();
    writeFileSync(join(from, "verdict.json"), "{");
    const result = run(from, "--to", to);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("verdict.json:");
    expect(readdirSync(to)).toEqual([]);
  });

  it("2.3 a wrong call prints the usage and exits with 2", () => {
    const result = run();
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Usage: node scripts/demo-after.ts <folder>");
  });

  it("2.4 the tests never wrote to the demo of the viewer", () => {
    for (const [folder, before] of [
      [DEMO_AFTER, demoBefore],
      [FIXTURE, fixtureBefore],
    ] as const) {
      for (const name of RUN_FILES) {
        expect(readFileSync(join(folder, name)).equals(before[name] as Buffer)).toBe(true);
      }
      expect(existsSync(join(folder, "extra"))).toBe(false);
    }
  });
});

describe("tech.md", () => {
  it("2.6 lists the command and says who writes the demo after", () => {
    const tech = readFileSync(join(ROOT, ".kiro", "steering", "tech.md"), "utf8");
    expect(tech).toContain("| `node scripts/demo-after.ts <folder>`");
    expect(tech).toContain(
      "`apps/viewer/public/demo/after` is written by `npm run demo` or by `node scripts/demo-after.ts` from the run files of a real hunt, and never by hand",
    );
  });
});
