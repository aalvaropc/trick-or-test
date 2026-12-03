import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseCommand, type SimpleCommand, type Word } from "../../../src/lock/core/shell-words.js";

const BASE = "/proj";

const words = (commands: readonly SimpleCommand[]): string[][] =>
  commands.map((c) => c.words.map((w) => w.text));
const targets = (commands: readonly SimpleCommand[]): string[][] =>
  commands.map((c) => c.writeTargets.map((w) => w.text));
const bases = (commands: readonly SimpleCommand[]): (string | undefined)[] =>
  commands.map((c) => c.base);
const only = (command: string): SimpleCommand => {
  const commands = parseCommand(command, BASE);
  expect(commands).toHaveLength(1);
  return commands[0] as SimpleCommand;
};
const wordAt = (command: string, index: number): Word => only(command).words[index] as Word;

describe("quoting", () => {
  it("4.5 single quotes, double quotes and backslash escapes are removed from a word", () => {
    expect(words(parseCommand(`echo 'a b' "c d" e\\ f 'g'"h"i`, BASE))).toEqual([
      ["echo", "a b", "c d", "e f", "ghi"],
    ]);
  });

  it('4.5 a backslash in double quotes escapes only $, `, ", \\ and a line feed', () => {
    expect(words(parseCommand(`echo "a\\$b" "c\\d" "e\\"f"`, BASE))).toEqual([
      ["echo", "a$b", "c\\d", 'e"f'],
    ]);
  });

  it("4.5 a word keeps which of its characters were unquoted, so a quoted * is not a glob", () => {
    expect(wordAt(`rm 'te*'`, 1).unquoted).toEqual([false, false, false]);
    expect(wordAt(`rm "x?"`, 1).unquoted).toEqual([false, false]);
    expect(wordAt(`rm y\\*z`, 1).unquoted).toEqual([true, false, true]);
    expect(wordAt(`rm w*`, 1).unquoted).toEqual([true, true]);
  });

  it("4.12 a $ or a backtick outside single quotes marks the word dynamic", () => {
    const [command] = parseCommand(`rm "$TMP/x" '$HOME' $X \`pwd\`/y "a\`b\`" plain`, BASE);
    expect(command?.words.map((w) => w.dynamic)).toEqual([
      false,
      true,
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it("4.12 a word that starts with ~ is not modelled, so it is dynamic", () => {
    expect(wordAt("rm ~/x", 1).dynamic).toBe(true);
    expect(wordAt("rm a~b", 1).dynamic).toBe(false);
  });

  it("4.5 a # at the start of a word begins a comment", () => {
    expect(words(parseCommand("rm a # rm b\nrm c#d", BASE))).toEqual([
      ["rm", "a"],
      ["rm", "c#d"],
    ]);
  });
});

describe("operators", () => {
  it("4.5 the operators &&, ||, ;, |, &, line feed, ( and ) split simple commands", () => {
    expect(words(parseCommand("a 1 && b 2 || c 3; d 4 | e 5 & f 6\ng 7 (h 8)", BASE))).toEqual([
      ["a", "1"],
      ["b", "2"],
      ["c", "3"],
      ["d", "4"],
      ["e", "5"],
      ["f", "6"],
      ["g", "7"],
      ["h", "8"],
    ]);
  });

  it("4.5 the content of $( ) and of backticks is a command of its own", () => {
    expect(words(parseCommand('echo $(rm a) `rm b` "x$(rm c "d)")"', BASE))).toEqual([
      ["echo", "$(rm a)", "`rm b`", 'x$(rm c "d)")'],
      ["rm", "a"],
      ["rm", "b"],
      ["rm", "c", "d)"],
    ]);
  });

  it("4.5 a nested substitution is a command of its own too", () => {
    expect(words(parseCommand("echo $(cat $(rm a))", BASE))).toEqual([
      ["echo", "$(cat $(rm a))"],
      ["cat", "$(rm a)"],
      ["rm", "a"],
    ]);
  });
});

describe("here-documents", () => {
  it("4.5 the body of <<WORD is data and not commands", () => {
    const commands = parseCommand("cat <<EOF > out.txt\nrm test/a.test.ts\nEOF\nrm b", BASE);
    expect(words(commands)).toEqual([["cat"], ["rm", "b"]]);
    expect(targets(commands)).toEqual([["out.txt"], []]);
  });

  it("4.5 the body of <<-WORD ends at a line of tabs and WORD", () => {
    expect(words(parseCommand("cat <<-EOF\n\trm x\n\tEOF\nrm y", BASE))).toEqual([
      ["cat"],
      ["rm", "y"],
    ]);
  });

  it("4.5 the body of <<'WORD' is data and not commands", () => {
    expect(words(parseCommand("cat <<'EOF'\nrm $x\nEOF\nrm z", BASE))).toEqual([
      ["cat"],
      ["rm", "z"],
    ]);
  });

  it("4.5 a here-string writes nothing", () => {
    const command = only("cat <<< test/a.test.ts");
    expect(command.words.map((w) => w.text)).toEqual(["cat"]);
    expect(command.writeTargets).toEqual([]);
  });
});

describe("redirections", () => {
  it("4.9 >, >>, >|, &>, N> and N>> take the next word as a target", () => {
    const command = only("cmd > a >> b >| c &> d 2> e 3>> f &>>g");
    expect(command.words.map((w) => w.text)).toEqual(["cmd"]);
    expect(command.writeTargets.map((w) => w.text)).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("4.9 2>&1, >&2, >&- and /dev/null are not paths, and < reads", () => {
    const command = only("cmd 2>&1 >&2 >&- > /dev/null 2>/dev/null < input.txt");
    expect(command.words.map((w) => w.text)).toEqual(["cmd"]);
    expect(command.writeTargets).toEqual([]);
  });

  it("4.9 a redirection with no command still writes its target", () => {
    expect(targets(parseCommand("> test/a.test.ts", BASE))).toEqual([["test/a.test.ts"]]);
  });

  it("4.9 a digit inside a word is not a file descriptor", () => {
    const command = only("echo a2>b");
    expect(command.words.map((w) => w.text)).toEqual(["echo", "a2"]);
    expect(command.writeTargets.map((w) => w.text)).toEqual(["b"]);
  });
});

describe("shells and leading words", () => {
  it.each([
    ["sh -c 'rm test/a.test.ts'"],
    ['bash -c "rm test/a.test.ts"'],
    ["zsh -c 'rm test/a.test.ts'"],
    ["bash -lc 'rm test/a.test.ts'"],
    ["/bin/sh -c 'rm test/a.test.ts'"],
  ])("4.5 %s classifies its string argument", (command) => {
    expect(words(parseCommand(command, BASE))).toContainEqual(["rm", "test/a.test.ts"]);
  });

  it.each([
    "A=1 rm x",
    "A=1 B='2 3' rm x",
    "env rm x",
    "env -i A=1 rm x",
    "env -u HOME rm x",
    "sudo rm x",
    "sudo -u root rm x",
    "command rm x",
    "exec rm x",
    "nohup rm x",
    "time rm x",
    "time -p rm x",
    "A=1 env B=2 sudo nohup time command rm x",
  ])("4.5 the leading words of %s are skipped to find the program", (command) => {
    expect(words(parseCommand(command, BASE))).toEqual([["rm", "x"]]);
  });

  it("4.5 a quoted assignment is not skipped", () => {
    expect(words(parseCommand("'A=1' rm x", BASE))).toEqual([["A=1", "rm", "x"]]);
  });
});

describe("cd tracking", () => {
  it("4.5 a literal cd changes the base of the later simple commands", () => {
    const commands = parseCommand("cd test && rm a.test.ts; rm b; cd sub && rm c", BASE);
    expect(bases(commands)).toEqual([
      "/proj",
      "/proj/test",
      "/proj/test",
      "/proj/test",
      "/proj/test/sub",
    ]);
  });

  it("4.5 a cd to an absolute path changes the base to it", () => {
    expect(bases(parseCommand("cd /srv/x && rm y", BASE))).toEqual(["/proj", "/srv/x"]);
  });

  it.each(["cd && rm x", "cd - && rm x", 'cd "$D" && rm x', "pushd test && rm x", "popd; rm x"])(
    "4.12 after %s later relative paths cannot be resolved",
    (command) => {
      expect(bases(parseCommand(command, BASE))[1]).toBeUndefined();
    },
  );

  it("4.5 a cd inside ( ) does not change the base after it", () => {
    expect(bases(parseCommand("(cd test && rm a) ; rm b", BASE))).toEqual([
      "/proj",
      "/proj/test",
      "/proj",
    ]);
  });

  it("4.5 a cd inside sh -c applies inside the string only", () => {
    const commands = parseCommand("sh -c 'cd test && rm a.test.ts' && rm b", BASE);
    const rmA = commands.find((c) => c.words[1]?.text === "a.test.ts");
    const rmB = commands.find((c) => c.words[1]?.text === "b");
    expect(rmA?.base).toBe("/proj/test");
    expect(rmB?.base).toBe("/proj");
  });
});

describe("purity", () => {
  it("4.6 the tokeniser and the glob matcher import no node: module and start no process", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    for (const name of ["shell-words.ts", "glob.ts"]) {
      const source = readFileSync(resolve(here, "../../../src/lock/core", name), "utf8");
      expect(source).not.toMatch(/from\s+["']node:/);
      expect(source).not.toMatch(/child_process|\bspawn\b|\bexecSync\b|\beval\(|new Function/);
    }
  });
});
