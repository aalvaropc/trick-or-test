import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const recordPath = join(root, "docs", "decisions", "0007-quality-gate-stop-output.md");
const record = existsSync(recordPath) ? readFileSync(recordPath, "utf8") : "";
const lines = record.split("\n");

/** The table row of a run: the line that starts with `| <run> |`. */
const row = (run: string): string => lines.find((line) => line.startsWith(`| ${run} |`)) ?? "";

describe("decision record 0007", () => {
  it("16.1 the record exists in MADR 4 form with status accepted", () => {
    expect(existsSync(recordPath)).toBe(true);
    expect(lines[0]).toBe("---");
    const end = lines.indexOf("---", 1);
    expect(end).toBeGreaterThan(0);
    expect(lines.slice(1, end)).toContain("status: accepted");
    expect(record).toMatch(/^# .+/m);
    expect(record).toContain("## Context and problem statement");
    expect(record).toContain("## Considered options");
    expect(record).toContain("## Decision outcome");
  });

  it.each([
    ["A", "Stop", "STDOUT", "0", "0 of 3"],
    ["B", "Stop", "STDERR", "0", "0 of 3"],
    ["C", "Stop", "STDERR", "1", "3 of 3"],
    ["D", "Stop", '`{"decision":"block","reason":"<marker>"}` on STDOUT', "0", "2 of 2"],
    ["E", "UserPromptSubmit", "STDOUT", "0", "4 of 4"],
    ["F", "PreToolUse and PostToolUse", "STDOUT", "0", "0 of 8"],
  ])(
    "16.1 run %s has one row with its trigger, output channel, exit code, result and date",
    (run, trigger, channel, exit, result) => {
      const cells = row(run)
        .split("|")
        .map((cell) => cell.trim());
      expect(cells[1]).toBe(run);
      expect(cells[2]).toBe(trigger);
      expect(cells[3]).toBe(channel);
      expect(cells[4]).toBe(exit);
      expect(row(run)).toContain(result);
      expect(row(run)).toContain("29 November 2026");
      expect(lines.filter((line) => line.startsWith(`| ${run} |`))).toHaveLength(1);
    },
  );

  it.each([
    "TRICKORTEST-MARKER-5db19e9bd28e",
    "TRICKORTEST-MARKER-c79a1006e456",
    "TRICKORTEST-MARKER-74ccba95e647",
    "TRICKORTEST-MARKER-8668ef72ba75",
    "TRICKORTEST-MARKER-683a74604477",
    "TRICKORTEST-MARKER-3dbd3ab51ecd",
    "TRICKORTEST-MARKER-4881bb064e9c",
  ])("16.1 the record holds the marker %s in full, with its evidence", (marker) => {
    expect(record).toContain(marker);
  });

  it("16.1 the record copies the hook file of each Stop and UserPromptSubmit run", () => {
    for (const variant of ["stop-out0 out 0", "stop-err0 err 0", "stop-err1 err 1 once"]) {
      expect(record).toContain(variant);
    }
    expect(record).toContain("stop-json0 json 0 once");
    expect(record).toContain("prompt-out0 out 0");
  });

  it("16.1 the record states the Kiro version", () => {
    expect(record).toContain("Kiro 1.4.154");
  });

  it("16.1 the record holds the reading of the extension code", () => {
    expect(record).toContain(
      "Exit 2 blocks and forwards standard error only for UserPromptSubmit, PreToolUse, PreTaskExec and PreCompact.",
    );
    expect(record).toContain(
      "Exit 0 forwards standard output only for SessionStart, UserPromptSubmit, PreTaskExec, PreCompact and PostCompact.",
    );
    expect(record).toContain(
      'For Stop: exit 1 means "continue", with standard error (or standard output when standard error is empty) as the reason',
    );
  });

  it("16.2 the record decides that the quality gate stays on Stop, and why", () => {
    expect(record).toContain("The quality gate stays on the `Stop` trigger");
    expect(record).toMatch(/exits with 1 when it fails/);
    expect(record).toMatch(/run C/);
  });

  it("16.3 the record explains the observation of 28 November 2026 as the failing case", () => {
    expect(record).toContain("28 November 2026");
    expect(record).toContain("The hook output flags lint issues in unrelated files");
    expect(record).toMatch(/the check had failed/i);
    expect(record).toMatch(/A passing check exits with 0 and sends nothing \(runs A and B\)/);
  });

  it("16.5 the record records Fact 11, measured on 30 November 2026", () => {
    expect(record).toContain("Fact 11");
    expect(record).toContain("30 November 2026");
    expect(record).toContain("in the order of the file names");
    expect(record).toContain("in one `<HOOK_INSTRUCTION>` block");
  });

  it("16.5 the record states what is still not measured", () => {
    expect(record).toContain("Kiro on macOS");
    expect(record).toMatch(/what Kiro does when a hook passes its timeout/i);
  });
});

describe("the quality gate hook file", () => {
  const hook = JSON.parse(
    readFileSync(join(root, ".kiro", "hooks", "quality-gate.json"), "utf8"),
  ) as {
    hooks: { description: string; trigger: string; action: { command: string }; timeout: number }[];
  };
  const gate = hook.hooks[0];

  it("16.4 the command, the trigger and the timeout stay as they are", () => {
    expect(hook.hooks).toHaveLength(1);
    expect(gate?.action.command).toBe("npm run check --silent");
    expect(gate?.trigger).toBe("Stop");
    expect(gate?.timeout).toBe(300);
  });

  it("16.4 the description says that failures come back to the agent and a pass sends nothing", () => {
    expect(gate?.description).toContain("failures of npm run check come back to the agent");
    expect(gate?.description).toContain("a passing check sends nothing");
  });
});
