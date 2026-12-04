// Successor of scripts/ci-lock-matrix.test.ts, retired by the owner on 4 December 2026 (38efb63).
// Every test is kept word for word except the expected `quality` job: by the owner's decision of the
// same day, Quality runs on Node 24 only (the ruleset of `main` requires "Quality (Node 24)"), and
// the Browser_Suite job is no longer part of CI (it runs with `npm run test:browser` before a change
// to the viewer). One test is added for that second decision.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ci = (): string => readFileSync(join(root, ".github", "workflows", "ci.yml"), "utf8");

/** The lines of one job of the workflow, from `  <name>:` to the next job or the end. */
const jobOf = (text: string, name: string): string[] => {
  const lines = text.split("\n");
  const start = lines.indexOf(`  ${name}:`);
  if (start === -1) return [];
  const end = lines.findIndex((line, index) => index > start && /^ {2}[a-z][\w-]*:$/.test(line));
  return lines.slice(start, end === -1 ? undefined : end);
};

const trimmed = (lines: readonly string[]): string[] => lines.map((line) => line.trim());

/** The `quality` job, on Node 24 only since 4 December 2026. */
const QUALITY_JOB = `  quality:
    name: Quality (Node \${{ matrix.node }})
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      fail-fast: false
      matrix:
        node: ["24"]
    steps:
      - name: Check out
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Set up Node.js
        uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: \${{ matrix.node }}
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Lint and format
        run: npx biome ci .

      - name: Type-check
        run: npm run typecheck

      - name: Test
        run: npm test

      - name: Build
        run: npm run build

      - name: Build viewer
        run: npm run build -w trick-or-test-viewer
`;

describe("the lock-matrix job of CI", () => {
  it("15.4 runs on ubuntu-latest with contents: read", () => {
    const job = trimmed(jobOf(ci(), "lock-matrix"));
    expect(job.length, "the job lock-matrix exists").toBeGreaterThan(0);
    expect(job).toContain("runs-on: ubuntu-latest");
    const permissions = job.indexOf("permissions:");
    expect(permissions).toBeGreaterThan(0);
    expect(job[permissions + 1]).toBe("contents: read");
  });

  it("15.4 checks out, sets up Node from .nvmrc, installs without scripts, builds and checks", () => {
    const job = trimmed(jobOf(ci(), "lock-matrix"));
    const at = (line: string): number => job.findIndex((entry) => entry.startsWith(line));
    expect(readFileSync(join(root, ".nvmrc"), "utf8").trim()).toBe("26");
    const order = [
      at("uses: actions/checkout@"),
      at("uses: actions/setup-node@"),
      job.indexOf("node-version-file: .nvmrc"),
      job.indexOf("run: npm ci --ignore-scripts"),
      job.indexOf("run: npm run build -w trick-or-test"),
      job.indexOf("run: npm run lock:matrix -- --check"),
    ];
    for (const index of order) expect(index).toBeGreaterThan(0);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(job).toContain("persist-credentials: false");
  });

  it("15.4 every action of the workflow is pinned to a commit SHA", () => {
    const uses = ci()
      .split("\n")
      .filter((line) => line.trim().startsWith("uses:"));
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/uses: [\w./-]+@[0-9a-f]{40} # v\d/);
  });

  it("15.4 the lock-matrix job uses the action SHAs of the existing jobs", () => {
    const shaOf = (lines: readonly string[], action: string): string | undefined =>
      lines.find((line) => line.includes(`uses: ${action}@`))?.trim();
    const quality = jobOf(ci(), "quality");
    const matrix = jobOf(ci(), "lock-matrix");
    for (const action of ["actions/checkout", "actions/setup-node"]) {
      expect(shaOf(matrix, action), action).toBe(shaOf(quality, action));
    }
  });

  it("15.4 the quality job is unchanged", () => {
    expect(`${jobOf(ci(), "quality").join("\n")}`).toBe(QUALITY_JOB);
  });

  it("the CI has no Browser_Suite job (owner's decision, 4 December 2026)", () => {
    expect(jobOf(ci(), "browser"), "a job named browser").toEqual([]);
    expect(ci()).not.toContain("test:browser");
  });
});
