// Feature: agent-guard, Property 3: A command that names a locked file by a literal target is denied, and a command of read-only words is allowed. Validates: Requirements 4.1, 4.9, 4.10
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type CommandView, classifyCommand } from "../../../src/lock/core/command-classifier.js";

const LOCKED = [
  "test/a.test.ts",
  "test/b.test.ts",
  "test/helpers/arbitraries.ts",
  "vitest.config.ts",
];
const FREE = ["src/cart.ts", "notes.txt", "test/new.test.ts", "out/report.json"];

const view: CommandView = {
  lockRoot: "/proj",
  locked: new Set(LOCKED.map((p) => `/proj/${p}`)),
  ownFiles: new Set<string>(),
  dirs: new Set(["/proj/test", "/proj/test/helpers", "/proj/src", "/proj/out"]),
  resolved: new Map(),
};

/** A path as a command may spell it: relative or absolute, bare or quoted. */
const spelled = (path: string): fc.Arbitrary<string> =>
  fc.tuple(fc.boolean(), fc.constantFrom("bare", "single", "double")).map(([absolute, quote]) => {
    const text = absolute ? `/proj/${path}` : path;
    return quote === "single" ? `'${text}'` : quote === "double" ? `"${text}"` : text;
  });

const writeForm = (target: string, other: string): fc.Arbitrary<string> =>
  fc.constantFrom(
    `rm ${target}`,
    `rm -f ${target}`,
    `sed -i s/a/b/ ${target}`,
    `echo x | tee ${target}`,
    `truncate -s 0 ${target}`,
    `chmod 600 ${target}`,
    `cp ${other} ${target}`,
    `mv ${target} ${other}`,
    `mv ${other} ${target}`,
    `ln -sf ${other} ${target}`,
    `install ${other} ${target}`,
    `dd if=/dev/zero of=${target}`,
    `echo x > ${target}`,
    `echo x >> ${target}`,
    `git checkout -- ${target}`,
    `git restore ${target}`,
    `git rm ${target}`,
    `git mv ${target} ${other}`,
  );

const prefix = fc.constantFrom("", "A=1 ", "sudo ", "env ", "nohup ");
const readOnlyProgram = fc.constantFrom(
  "cat",
  "ls -la",
  "grep -n x",
  "head -5",
  "tail -20",
  "wc -l",
  "echo",
  "git diff",
  "git log --oneline",
  "git status",
  "git add",
  "npm test",
);
const safeRedirect = fc.constantFrom("", " 2>&1", " >&2", " > /dev/null");
const joiner = fc.constantFrom(" && ", " ; ", " | ", " || ");

const readOnlyCommand: fc.Arbitrary<string> = fc
  .tuple(
    readOnlyProgram,
    fc.array(fc.oneof(...[...LOCKED, ...FREE].map(spelled)), { maxLength: 3 }),
    safeRedirect,
  )
  .map(([program, paths, redirect]) => `${[program, ...paths].join(" ")}${redirect}`);

describe("Property 3: literal targets of write commands are denied, read-only commands are allowed", () => {
  it("4.10 a Write_Capable_Command that names a Locked_File by a literal path as a target is denied", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...LOCKED).chain((path) =>
          fc.tuple(
            fc.constant(path),
            spelled(path).chain((target) =>
              fc.constantFrom(...FREE).chain((other) => writeForm(target, other)),
            ),
          ),
        ),
        prefix,
        fc.option(fc.tuple(readOnlyCommand, joiner), { nil: undefined }),
        ([path, write], lead, before) => {
          const command =
            before === undefined ? `${lead}${write}` : `${before[0]}${before[1]}${lead}${write}`;
          expect(classifyCommand(command, "/proj", view)).toEqual({
            kind: "deny",
            category: "locked",
            path,
          });
        },
      ),
    );
  });

  it("4.9 a command of read-only words, literal paths and the safe redirections is allowed", () => {
    fc.assert(
      fc.property(
        fc.array(readOnlyCommand, { minLength: 1, maxLength: 3 }),
        joiner,
        (parts, glue) => {
          expect(classifyCommand(parts.join(glue), "/proj", view)).toEqual({ kind: "allow" });
        },
      ),
    );
  });
});
