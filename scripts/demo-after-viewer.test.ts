import { spawnSync } from "node:child_process";
import {
  cpSync,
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
import { afterAll, describe, expect, it } from "vitest";
import { checkViewerFacts, RUN_FILES, type Texts } from "./demo-after-core.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = join(ROOT, "apps", "viewer", "public", "demo");
const BEFORE_HISTORY = readFileSync(join(DEMO, "before", "history.jsonl"), "utf8");
const committed = (): Texts =>
  Object.fromEntries(
    RUN_FILES.map((name) => [name, readFileSync(join(DEMO, "after", name), "utf8")]),
  );
const historyLines = (): string[] =>
  (committed()["history.jsonl"] ?? "").split("\n").filter((line) => line.trim() !== "");
const SURVIVOR = "oath-7.4-negative-discount-allowed";

describe("checkViewerFacts: what the viewer's committed demo tests hold for the demo after", () => {
  it("2.7 the committed demo after passes", () => {
    expect(checkViewerFacts(committed(), BEFORE_HISTORY)).toEqual({
      ok: true,
      survivorStatus: "Killed",
    });
  });

  it("2.7 a history of one or of three lines is refused, naming test 14.7", () => {
    const [first, second] = historyLines();
    for (const history of [`${first}\n`, `${first}\n${second}\n${second}\n`]) {
      expect(
        checkViewerFacts({ ...committed(), "history.jsonl": history }, BEFORE_HISTORY),
      ).toEqual({
        ok: false,
        file: "history.jsonl",
        reason:
          "it must have exactly two lines, the first equal to the before line (viewer test 14.7)",
      });
    }
  });

  it("2.7 a first line that is not the before line is refused, naming test 14.7", () => {
    const [, second] = historyLines();
    expect(
      checkViewerFacts(
        { ...committed(), "history.jsonl": `${second}\n${second}\n` },
        BEFORE_HISTORY,
      ),
    ).toMatchObject({ ok: false, file: "history.jsonl" });
  });

  it("2.7 the survivor 7.4 not killed is refused, naming test 14.9", () => {
    const json = JSON.parse(committed()["mutation-report.json"] ?? "{}") as {
      files: Record<string, { mutants: { id: string; status: string }[] }>;
    };
    for (const file of Object.values(json.files)) {
      for (const mutant of file.mutants) if (mutant.id === SURVIVOR) mutant.status = "Survived";
    }
    expect(
      checkViewerFacts(
        { ...committed(), "mutation-report.json": JSON.stringify(json) },
        BEFORE_HISTORY,
      ),
    ).toEqual({
      ok: false,
      file: "mutation-report.json",
      reason: `${SURVIVOR} is Survived, not Killed (viewer test 14.9)`,
    });
  });

  it("2.7 a second line whose newlyKilledIds misses 7.4 is refused, naming test 14.9", () => {
    const [first, second] = historyLines();
    const record = JSON.parse(second ?? "{}") as { newlyKilledIds: string[] };
    record.newlyKilledIds = record.newlyKilledIds.filter((id) => id !== SURVIVOR);
    expect(
      checkViewerFacts(
        { ...committed(), "history.jsonl": `${first}\n${JSON.stringify(record)}\n` },
        BEFORE_HISTORY,
      ),
    ).toEqual({
      ok: false,
      file: "history.jsonl",
      reason: `the second line does not list ${SURVIVOR} in newlyKilledIds (viewer test 14.9)`,
    });
  });

  it("2.7 a machine path or the scratch folder in a file is refused, naming test 14.10", () => {
    for (const marker of ["/home/", "/Users/", "/tmp/", "C:\\x", ".trickortest"]) {
      const verdict = (committed()["verdict.json"] ?? "").replace(
        '"specName": "cart-pricing"',
        `"specName": "cart-pricing", "note": ${JSON.stringify(marker)}`,
      );
      expect(checkViewerFacts({ ...committed(), "verdict.json": verdict }, BEFORE_HISTORY)).toEqual(
        {
          ok: false,
          file: "verdict.json",
          reason: "it holds a machine path or .trickortest (viewer test 14.10)",
        },
      );
    }
  });
});

describe("the command refuses run files that the viewer's tests would reject", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-demo-viewer-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  it("2.7 a history of three lines writes nothing and exits with 1", () => {
    const from = join(base, "hunt");
    const to = join(base, "after");
    cpSync(join(DEMO, "after"), from, { recursive: true });
    mkdirSync(to);
    const [first, second] = historyLines();
    writeFileSync(join(from, "history.jsonl"), `${first}\n${second}\n${second}\n`);
    const result = spawnSync(
      process.execPath,
      [join(ROOT, "scripts", "demo-after.ts"), from, "--to", to],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("history.jsonl:");
    expect(result.stderr).toContain("viewer test 14.7");
    expect(readdirSync(to)).toEqual([]);
  });
});
