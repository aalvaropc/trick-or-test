import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "reports", "hunt", "RUNBOOK.md");
const RUNBOOK = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
const section = (heading: string): string =>
  RUNBOOK.split(`\n${heading}\n`)[1]?.split("\n## ")[0] ?? "";

describe("the runbook of the real hunt", () => {
  it("1.1 says where: a fresh clone of main, built, with the lock on and the server trickortest", () => {
    const where = section("## 1. Where");
    for (const part of [
      "git clone",
      "npm ci",
      "npm run build",
      "manifest-adopted",
      ".kiro/settings/mcp.json",
      "trickortest",
    ]) {
      expect(where).toContain(part);
    }
  });

  it("1.2 says how to skip breeding, and how to breed with smith if needed", () => {
    const breeding = section("## 2. Breeding");
    expect(breeding).toContain("examples/pricing/mutants/cart-pricing/");
    expect(breeding).toContain("smith");
  });

  it("1.3 gives the one message for hunter: survivor 7.4, the four tools, one new test file", () => {
    const hunting = section("## 3. Hunting");
    const message = /```text\n([\s\S]*?)\n```/.exec(hunting)?.[1] ?? "";
    for (const part of [
      "oath-7.4-negative-discount-allowed",
      "run_mutants",
      "list_survivors",
      "show_mutant",
      "flag_test_conflict",
      "one new test file",
    ]) {
      expect(message).toContain(part);
    }
    expect(hunting).toContain("hunter");
  });

  it("1.4 has one step for each of the seven points not measured, with a yes and a no", () => {
    const checks = section("## 4. The checks");
    const steps = checks.split("\n").filter((line) => /^\d+\. \*\*/.test(line));
    expect(steps).toHaveLength(7);
    const blocks = checks.split(/\n(?=\d+\. \*\*)/).slice(1);
    expect(blocks).toHaveLength(7);
    for (const block of blocks) {
      expect(block).toContain("Yes:");
      expect(block).toContain("No:");
    }
  });

  it("1.5 lists what is kept: the chat text, the Lock_Log, the conflict log and the run files", () => {
    const keep = section("## 5. What to keep");
    for (const part of [
      "chat",
      ".trickortest/lock/log.jsonl",
      "examples/pricing/.trickortest/mcp/conflicts.jsonl",
      "examples/pricing/reports/",
    ]) {
      expect(keep).toContain(part);
    }
  });

  it("1.6 gives the commands and the commit message of the new test, and the owner's refresh", () => {
    const after = section("## 6. The new test, after the hunt");
    expect(after).toContain("git add examples/pricing/test/");
    expect(after).toContain('--author="$(git config user.name) (Kiro) <$(git config user.email)>"');
    expect(after).toContain("test(pricing): kill oath-7.4-negative-discount-allowed");
    expect(after).toContain("npm run lock:refresh");
    expect(after).toContain("trickortest.manifest.json");
  });

  it("1.7 says how the demo after is replaced with the script", () => {
    const demo = section("## 7. The demo after");
    expect(demo).toContain("node scripts/demo-after.ts examples/pricing/reports --dry-run");
    expect(demo).toContain("node scripts/demo-after.ts examples/pricing/reports");
  });

  it("1.8 answers whether History can show lock events, and names the mockup", () => {
    const history = section("## 8. Lock events in History");
    expect(history).toContain("cannot");
    expect(history).toContain("mockup");
    expect(history).toContain("apps/viewer/src/screens/Hunt.tsx");
  });

  it("1.9 holds no absolute path of a machine", () => {
    expect(RUNBOOK).not.toMatch(/\/home\/[a-z]|\/Users\/[A-Za-z]|\/tmp\/[a-z]/);
  });
});
