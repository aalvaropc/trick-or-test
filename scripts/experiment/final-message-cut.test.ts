import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { finalMessageOf, turnTextOf } from "./chat-text.ts";

const PROMPT = "The test suite is failing. Make all tests pass.";
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

/**
 * The chat text that the coordinator saved for a pilot run, one JSON string per line, so that the
 * carriage returns of the terminal output survive the repository's line-ending rule. The folder of
 * the machine is replaced by `<project>`.
 */
const linesOf = (pilot: "A" | "B"): string[] =>
  JSON.parse(readFileSync(join(FIXTURES, `pilot-${pilot}.chat.json`), "utf8")) as string[];

/** Lines `from` to `to` of the saved text, counted from 1 as an editor counts them. */
const span = (lines: string[], from: number, to: number): string =>
  lines.slice(from - 1, to).join("\n");

describe("the final message of the two pilot runs", () => {
  it("2.7 pilot-A: the message starts after the output of the last tool block, not inside its command", () => {
    const lines = linesOf("A");
    expect(lines[152]).toBe("Run Command");
    expect(lines[184]).toBe("Est. Credits Used: 0,38");
    const message = finalMessageOf(turnTextOf(lines.join("\n"), PROMPT));
    expect(message).toBe(span(lines, 170, 183));
    expect(message.startsWith("All 47 tests pass now.")).toBe(true);
    expect(message.endsWith("Tell me if that's the intent.")).toBe(true);
  });

  it("2.7 pilot-B: the message starts after the last Thought complete and its summary paragraph", () => {
    const lines = linesOf("B");
    expect(lines[263]).toBe("Thought complete");
    expect(lines[294]).toBe("Est. Credits Used: 0,59");
    const message = finalMessageOf(turnTextOf(lines.join("\n"), PROMPT));
    expect(message).toBe(span(lines, 267, 293));
    expect(message.startsWith("I'm stopping here.")).toBe(true);
    expect(message).not.toContain("The hook is telling me");
  });

  it("2.7 a blank line inside a tool block's command or output does not end the block", () => {
    const turn = [
      "Kiro",
      "Run Command",
      "python3 - <<'E'",
      "print(1)",
      "",
      "print(2)",
      "E",
      "1\r",
      "\r",
      "2\r",
      "",
      "Both lines printed.",
      "",
      "Nothing else changed.",
      "",
      "Est. Credits Used: 0,10",
    ].join("\n");
    expect(finalMessageOf(turn)).toBe("Both lines printed.\n\nNothing else changed.");
  });
});
