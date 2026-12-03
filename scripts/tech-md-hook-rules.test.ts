import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tech = (): string => readFileSync(join(root, ".kiro", "steering", "tech.md"), "utf8");

/** The bullet of tech.md that starts with `- <start>`, or `undefined`. */
const bulletOf = (start: string): string | undefined =>
  tech()
    .split("\n")
    .find((line) => line.startsWith(`- ${start}`));

const missing = (text: string | undefined, phrases: readonly string[]): string[] =>
  phrases.filter((phrase) => !(text ?? "").includes(phrase));

describe("the hook rules of tech.md", () => {
  it("17.7 the rule Hook exit codes exists", () => {
    expect(bulletOf("**Hook exit codes.**"), "the bullet **Hook exit codes.**").toBeDefined();
  });

  it("17.1 exit 2 blocks and stdout reaches the agent only in the measured triggers", () => {
    expect(
      missing(bulletOf("**Hook exit codes.**"), [
        "Exit `2` blocks only in `PreToolUse`, `UserPromptSubmit`, `PreTaskExec` and `PreCompact`",
        "stdout reaches the agent only in `SessionStart`, `UserPromptSubmit`, `PreTaskExec`, `PreCompact` and `PostCompact`",
      ]),
    ).toEqual([]);
  });

  it("17.2 PreToolUse and PostToolUse stdout, the ask decision, and PostToolUse cannot block or speak", () => {
    expect(
      missing(bulletOf("**Hook exit codes.**"), [
        "does not reach the agent",
        '"permissionDecision":"ask"',
        "can neither block nor speak",
      ]),
    ).toEqual([]);
  });

  it("17.3 a Stop hook speaks only with exit 1 or the block decision, and Stop hooks do not run again", () => {
    expect(
      missing(bulletOf("**Hook exit codes.**"), [
        "A `Stop` hook speaks only with exit `1`",
        '{"decision":"block","reason":"..."}',
        "do not run again",
      ]),
    ).toEqual([]);
  });

  it("17.4 the entry points lock-pre-write and lock-pre-shell use exit code 2, and the quality gate exit 1", () => {
    expect(
      missing(bulletOf("**Hook exit codes.**"), [
        "The entry points `lock-pre-write` and `lock-pre-shell` use exit code `2`",
        "except the exit `1` of the `quality-gate` hook at `Stop`",
      ]),
    ).toEqual([]);
  });

  it("17.7 the sentence that only lock uses exit code 2 is gone", () => {
    expect(tech()).not.toContain("is used only by `lock`");
  });

  it("17.5 the rule Hook entry points stay small names the entry points, the Launcher and the import limits", () => {
    const bullet = bulletOf("**Hook entry points stay small.**");
    expect(bullet, "the bullet **Hook entry points stay small.**").toBeDefined();
    expect(
      missing(bullet, [
        "`lock-pre-write`",
        "`lock-pre-shell`",
        "`lock-post`",
        "`lock-notice`",
        "`lock-stop`",
        "`lock-refresh`",
        "`packages/engine/launcher/lock-launch.mjs`",
        "import only `node:` built-ins, modules of the Lock and `zod`, and nothing else",
      ]),
    ).toEqual([]);
  });

  it("17.8 the scratch rule says to delete the folders of .trickortest/ by name and never the lock folder", () => {
    expect(
      missing(bulletOf("**Scratch files stay inside the repository.**"), [
        "The lock keeps its files in `.trickortest/lock/`, so an agent deletes the other folders of `.trickortest/` by name and never `.trickortest` itself or `.trickortest/lock`.",
      ]),
    ).toEqual([]);
  });
});
