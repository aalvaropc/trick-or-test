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
const DEMO = join(ROOT, "apps", "viewer", "public", "demo");
const BEFORE_VERDICT = readFileSync(join(DEMO, "before", "verdict.json"), "utf8");
const committed = (): Texts =>
  Object.fromEntries(
    RUN_FILES.map((name) => [name, readFileSync(join(DEMO, "after", name), "utf8")]),
  );

type VerdictLike = {
  baselineTests: { id: string }[];
  mutants: { id: string; species: string; killingTests: string[] }[];
};
const withVerdict = (change: (verdict: VerdictLike) => void): Texts => {
  const verdict = JSON.parse(committed()["verdict.json"] ?? "{}") as VerdictLike;
  change(verdict);
  return { ...committed(), "verdict.json": JSON.stringify(verdict) };
};
const isGuard = (id: string): boolean => id.startsWith("extra/");

describe("checkAgreementFacts: what the run agreement test holds for the demo after", () => {
  it("2.8 the committed demo after passes", () => {
    expect(checkAgreementFacts(committed(), BEFORE_VERDICT)).toEqual({
      ok: true,
      survivorStatus: "Killed",
    });
  });

  it("2.8 a verdict without a test file that is new since before is refused, naming test 11.12", () => {
    const texts = withVerdict((verdict) => {
      verdict.baselineTests = verdict.baselineTests.filter((test) => !isGuard(test.id));
    });
    expect(checkAgreementFacts(texts, BEFORE_VERDICT)).toEqual({
      ok: false,
      file: "verdict.json",
      reason: "no test file is in after and not in before (run agreement test 11.12)",
    });
  });

  it("2.8 a new test file that kills only spec mutants is refused, naming test 11.12", () => {
    const texts = withVerdict((verdict) => {
      for (const mutant of verdict.mutants) {
        if (mutant.species !== "Oathbreaker") {
          mutant.killingTests = mutant.killingTests.filter((test) => !isGuard(test));
        }
      }
    });
    expect(checkAgreementFacts(texts, BEFORE_VERDICT)).toEqual({
      ok: false,
      file: "verdict.json",
      reason:
        "no mechanical mutant has a killing test in a new test file (run agreement test 11.12)",
    });
  });
});

describe("the command refuses a new test file that kills no mechanical mutant", () => {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-demo-agreement-")));
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  it("2.8 writes nothing and exits with 1", () => {
    const from = join(base, "hunt");
    const to = join(base, "after");
    cpSync(join(DEMO, "after"), from, { recursive: true });
    mkdirSync(to);
    const texts = withVerdict((verdict) => {
      for (const mutant of verdict.mutants) {
        if (mutant.species !== "Oathbreaker") {
          mutant.killingTests = mutant.killingTests.filter((test) => !isGuard(test));
        }
      }
    });
    writeFileSync(join(from, "verdict.json"), texts["verdict.json"] ?? "");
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
