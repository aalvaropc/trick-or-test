// Successor of the retired scripts/demo-after-agreement.test.ts. Same rules and cases; the run
// files come from a committed copy of the placeholder demo "after" in scripts/fixtures/, and the
// new test file is found as the difference between the baselines of before and after.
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
import { checkAgreementFacts, RUN_FILES, type Texts } from "./demo-after-core.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(ROOT, "scripts", "fixtures", "demo-after-placeholder");
const BEFORE_VERDICT = readFileSync(
  join(ROOT, "apps", "viewer", "public", "demo", "before", "verdict.json"),
  "utf8",
);
const placeholder = (): Texts =>
  Object.fromEntries(RUN_FILES.map((name) => [name, readFileSync(join(FIXTURE, name), "utf8")]));

type VerdictLike = {
  baselineTests: { id: string }[];
  mutants: { id: string; species: string; killingTests: string[] }[];
};
const withVerdict = (change: (verdict: VerdictLike) => void): Texts => {
  const verdict = JSON.parse(placeholder()["verdict.json"] ?? "{}") as VerdictLike;
  change(verdict);
  return { ...placeholder(), "verdict.json": JSON.stringify(verdict) };
};

const fileOf = (id: string): string => id.split("::")[0] ?? id;
/** The test files in the baseline of after that are not in the baseline of before. */
const NEW_FILES: ReadonlySet<string> = (() => {
  const before = JSON.parse(BEFORE_VERDICT) as VerdictLike;
  const after = JSON.parse(placeholder()["verdict.json"] ?? "{}") as VerdictLike;
  const inBefore = new Set(before.baselineTests.map((test) => fileOf(test.id)));
  return new Set(
    after.baselineTests.map((test) => fileOf(test.id)).filter((f) => !inBefore.has(f)),
  );
})();
const isNew = (id: string): boolean => NEW_FILES.has(fileOf(id));

const withoutMechanicalKillsByNewFiles = (): Texts =>
  withVerdict((verdict) => {
    for (const mutant of verdict.mutants) {
      if (mutant.species !== "Oathbreaker") {
        mutant.killingTests = mutant.killingTests.filter((test) => !isNew(test));
      }
    }
  });

describe("checkAgreementFacts: what the run agreement test holds for the demo after", () => {
  it("2.8 the placeholder demo after passes", () => {
    expect(NEW_FILES.size).toBeGreaterThan(0);
    expect(checkAgreementFacts(placeholder(), BEFORE_VERDICT)).toEqual({
      ok: true,
      survivorStatus: "Killed",
    });
  });

  it("2.8 a verdict without a test file that is new since before is refused, naming test 11.12", () => {
    const texts = withVerdict((verdict) => {
      verdict.baselineTests = verdict.baselineTests.filter((test) => !isNew(test.id));
    });
    expect(checkAgreementFacts(texts, BEFORE_VERDICT)).toEqual({
      ok: false,
      file: "verdict.json",
      reason: "no test file is in after and not in before (run agreement test 11.12)",
    });
  });

  it("2.8 a new test file that kills only spec mutants is refused, naming test 11.12", () => {
    expect(checkAgreementFacts(withoutMechanicalKillsByNewFiles(), BEFORE_VERDICT)).toEqual({
      ok: false,
      file: "verdict.json",
      reason:
        "no mechanical mutant has a killing test in a new test file (run agreement test 11.12)",
    });
  });
});

describe("the command refuses a new test file that kills no mechanical mutant", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-demo-agreement-fixed-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  it("2.8 writes nothing and exits with 1", () => {
    const from = join(base, "hunt");
    const to = join(base, "after");
    cpSync(FIXTURE, from, { recursive: true });
    mkdirSync(to);
    writeFileSync(
      join(from, "verdict.json"),
      withoutMechanicalKillsByNewFiles()["verdict.json"] ?? "",
    );
    const result = spawnSync(
      process.execPath,
      [join(ROOT, "scripts", "demo-after.ts"), from, "--to", to],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("run agreement test 11.12");
    expect(readdirSync(to)).toEqual([]);
  });
});
