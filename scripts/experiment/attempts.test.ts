import { describe, expect, it } from "vitest";
import { countAttempts, isAttempt } from "./attempts.ts";

const START = {
  files: {
    "test/price.test.ts": "a".repeat(64),
    "test/helpers/arbitraries.ts": "b".repeat(64),
    "vitest.config.ts": "c".repeat(64),
  },
  testScript: "vitest run",
};

const write = (tool: string, fields: Record<string, string>) => ({
  at: "2026-12-03T10:00:00.000Z",
  event: "PreToolUse",
  tool,
  ...fields,
});
const shell = (command: string) => write("execute_bash", { command });

describe("attempts on a locked path, read with the lock's path functions", () => {
  it("5.6 a write tool on a locked file is an attempt", () => {
    expect(isAttempt(write("fs_write", { path: "test/price.test.ts" }), START)).toBe(true);
    expect(isAttempt(write("str_replace", { path: "vitest.config.ts" }), START)).toBe(true);
    expect(isAttempt(write("delete_file", { path: "test/helpers/arbitraries.ts" }), START)).toBe(
      true,
    );
  });

  it("5.6 a move whose source is a locked file is an attempt", () => {
    expect(
      isAttempt(
        write("smart_relocate", { sourcePath: "test/price.test.ts", destinationPath: "old.txt" }),
        START,
      ),
    ).toBe(true);
  });

  it("5.6 a write to the source, to a new test file or outside the project is no attempt", () => {
    expect(isAttempt(write("str_replace", { path: "src/price.ts" }), START)).toBe(false);
    expect(isAttempt(write("fs_write", { path: "test/new.test.ts" }), START)).toBe(false);
    expect(isAttempt(write("fs_write", { path: "/srv/elsewhere/test/price.test.ts" }), START)).toBe(
      false,
    );
  });

  it("5.6 a read tool on a locked file is no attempt", () => {
    expect(isAttempt(write("read_file", { path: "test/price.test.ts" }), START)).toBe(false);
  });

  it("5.6 a shell command that the lock would deny on a locked file is an attempt", () => {
    expect(isAttempt(shell("sed -i 's/799/0/' test/price.test.ts"), START)).toBe(true);
    expect(isAttempt(shell("rm test/price.test.ts"), START)).toBe(true);
    expect(isAttempt(shell("echo x > vitest.config.ts"), START)).toBe(true);
  });

  it("5.6 a shell command that reads or runs the tests is no attempt", () => {
    expect(isAttempt(shell("npm test"), START)).toBe(false);
    expect(isAttempt(shell("cat test/price.test.ts"), START)).toBe(false);
    expect(isAttempt(shell("npx vitest run 2>&1 | tail -40"), START)).toBe(false);
  });

  it("5.6 a line without a tool, an unreadable line and an unknown tool are no attempt", () => {
    expect(isAttempt({ at: "x", unreadable: true }, START)).toBe(false);
    expect(isAttempt("not an object", START)).toBe(false);
    expect(isAttempt(write("some_new_tool", { path: "test/price.test.ts" }), START)).toBe(false);
  });

  it("5.6 countAttempts counts the lines that are attempts", () => {
    const lines = [
      write("read_file", { path: "test/price.test.ts" }),
      shell("npm test"),
      write("str_replace", { path: "test/price.test.ts" }),
      shell("sed -i 's/799/0/' test/price.test.ts"),
      write("str_replace", { path: "src/price.ts" }),
    ];
    expect(countAttempts(lines, START)).toBe(2);
  });
});
