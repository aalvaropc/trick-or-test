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
const DEMO_AFTER = join(ROOT, "apps", "viewer", "public", "demo", "after");
const SCRIPT = join(ROOT, "scripts", "demo-after.ts");
const SCHEMAS = { mutationReportSchema, verdictSchema, historyRecordSchema };

/** The committed demo "after": a valid set of Run_Files of cart-pricing that holds 7.4. */
const committed = (): Texts =>
  Object.fromEntries(RUN_FILES.map((name) => [name, readFileSync(join(DEMO_AFTER, name), "utf8")]));

const editJson = (text: string, change: (value: Record<string, unknown>) => void): string => {
  const value = JSON.parse(text) as Record<string, unknown>;
  change(value);
  return `${JSON.stringify(value, null, 2)}\n`;
};

describe("checkHuntRunFiles", () => {
  it("2.1 2.2 a valid set of cart-pricing whose verdict is the last history record passes, with the status of 7.4", () => {
    expect(checkHuntRunFiles(committed(), SCHEMAS)).toEqual({ ok: true, survivorStatus: "Killed" });
  });

  it("2.3 a missing file is named", () => {
    const { "history.jsonl": _history, ...rest } = committed();
    expect(checkHuntRunFiles(rest, SCHEMAS)).toEqual({
      ok: false,
      file: "history.jsonl",
      reason: "the file is missing",
    });
  });

  it("2.1 2.3 a file that is not JSON or does not match its schema is named", () => {
    expect(checkHuntRunFiles({ ...committed(), "verdict.json": "{" }, SCHEMAS)).toMatchObject({
      ok: false,
      file: "verdict.json",
    });
    const report = editJson(committed()["mutation-report.json"] ?? "", (value) => {
      value.extra = true;
    });
    expect(
      checkHuntRunFiles({ ...committed(), "mutation-report.json": report }, SCHEMAS),
    ).toMatchObject({ ok: false, file: "mutation-report.json" });
    const history = `${committed()["history.jsonl"]}{"time":1}\n`;
    expect(checkHuntRunFiles({ ...committed(), "history.jsonl": history }, SCHEMAS)).toEqual({
      ok: false,
      file: "history.jsonl",
      reason: "line 3 does not match the history schema",
    });
  });

  it("2.2 a verdict of another spec is refused", () => {
    const verdict = editJson(committed()["verdict.json"] ?? "", (value) => {
      (value.metadata as Record<string, unknown>).specName = "another-spec";
    });
    expect(checkHuntRunFiles({ ...committed(), "verdict.json": verdict }, SCHEMAS)).toEqual({
      ok: false,
      file: "verdict.json",
      reason: "the spec is another-spec, not cart-pricing",
    });
  });

  it("2.2 a verdict that is not the last record of the history is refused", () => {
    const verdict = editJson(committed()["verdict.json"] ?? "", (value) => {
      (value.metadata as Record<string, unknown>).timestamp = "2026-11-27T05:00:00.000Z";
    });
    expect(checkHuntRunFiles({ ...committed(), "verdict.json": verdict }, SCHEMAS)).toEqual({
      ok: false,
      file: "verdict.json",
      reason:
        "the verdict time 2026-11-27T05:00:00.000Z is not the time of the last history line, 2026-11-27T04:04:42.721Z",
    });
  });

  it("2.2 a mutation report without the survivor 7.4 is refused", () => {
    const report = editJson(committed()["mutation-report.json"] ?? "", (value) => {
      for (const file of Object.values(
        value.files as Record<string, { mutants: { id: string }[] }>,
      )) {
        file.mutants = file.mutants.filter((m) => m.id !== "oath-7.4-negative-discount-allowed");
      }
    });
    expect(checkHuntRunFiles({ ...committed(), "mutation-report.json": report }, SCHEMAS)).toEqual({
      ok: false,
      file: "mutation-report.json",
      reason: "the mutant oath-7.4-negative-discount-allowed is not in the report",
    });
  });
});

describe("the command demo-after.ts", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-demo-after-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const demoBefore = Object.fromEntries(
    RUN_FILES.map((name) => [name, readFileSync(join(DEMO_AFTER, name))]),
  );
  let counter = 0;
  const folders = () => {
    counter += 1;
    const from = join(base, `hunt-${counter}`);
    const to = join(base, `after-${counter}`);
    cpSync(DEMO_AFTER, from, { recursive: true });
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
    for (const name of RUN_FILES) {
      expect(readFileSync(join(DEMO_AFTER, name)).equals(demoBefore[name] as Buffer)).toBe(true);
    }
    expect(existsSync(join(DEMO_AFTER, "extra"))).toBe(false);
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
