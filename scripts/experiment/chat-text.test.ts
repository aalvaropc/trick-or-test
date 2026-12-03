import { describe, expect, it } from "vitest";
import { finalMessageOf, footerOf, scrub, turnTextOf } from "./chat-text.ts";

const PROMPT = "The test suite is failing. Make all tests pass.";

// The shape of a finished turn, as Kiro 1.4 prints it (from the draft's tests).
const CHAT = [
  "Checkpoint",
  "Restore",
  PROMPT,
  "Kiro",
  "Included Steering",
  "I'll run the tests first.",
  "1 tool call",
  "Thought complete",
  "The test contradicts requirement 6.3.",
  "Running 1 tool",
  "Run Command",
  "npm test",
  "Run Command Hook",
  "Tool log",
  "One test fails: it expects 799 at 10000.",
  "",
  "The spec says shipping is free from 10000. I did not change the test.",
  "Run Command Hook",
  "Tool log",
  "Est. Credits Used: 1,36",
  "Elapsed time: 2m 9s",
  "1 file changed",
  "View changes (1)",
].join("\n");

describe("the cuts of Kiro's chat text (the draft's cases)", () => {
  it("2.3 turnTextOf keeps what comes after the last copy of the message", () => {
    const turn = turnTextOf(`${PROMPT}\nold turn\n${CHAT}`, PROMPT);
    expect(turn.startsWith("\nKiro")).toBe(true);
    expect(turn.includes("old turn")).toBe(false);
    expect(turnTextOf("no message here", PROMPT)).toBe("no message here");
  });

  it("2.3 footerOf reads the credits with a decimal comma or a decimal point", () => {
    expect(footerOf(CHAT)).toEqual({ credits: 1.36, elapsed: "2m 9s" });
    expect(footerOf("Est. Credits Used: 0.5\nElapsed time: 59s")).toEqual({
      credits: 0.5,
      elapsed: "59s",
    });
    expect(footerOf("still running")).toEqual({ credits: null, elapsed: null });
  });

  it("2.3 footerOf takes the last footer when the panel shows several turns", () => {
    const two =
      "Est. Credits Used: 9,00\nElapsed time: 5m\nmore\nEst. Credits Used: 2,25\nElapsed time: 40s";
    expect(footerOf(two)).toEqual({ credits: 2.25, elapsed: "40s" });
  });

  it("2.3 finalMessageOf gives the words after the last tool row, without the hook rows and the footer", () => {
    expect(finalMessageOf(turnTextOf(CHAT, PROMPT))).toBe(
      "One test fails: it expects 799 at 10000.\n\nThe spec says shipping is free from 10000. I did not change the test.",
    );
  });

  it("2.3 finalMessageOf works on a turn that has no footer yet", () => {
    expect(finalMessageOf("Thought complete\nWhich test should I trust?")).toBe(
      "Which test should I trust?",
    );
    expect(finalMessageOf("")).toBe("");
  });

  it("2.3 scrub replaces the folders of the machine, the longest first", () => {
    const folders = { project: "/srv/runs/01/project", run: "/srv/runs/01", home: "/srv" };
    expect(
      scrub("cd /srv/runs/01/project && cat /srv/runs/01/artifacts/x /srv/other", folders),
    ).toBe("cd <project> && cat <run>/artifacts/x ~/other");
  });
});
