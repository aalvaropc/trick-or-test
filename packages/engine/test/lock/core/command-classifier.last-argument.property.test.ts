// Feature: agent-guard, Property 4: cp, ln and install look at the last argument only, and mv at every argument. Validates: Requirements 4.8
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type CommandView, classifyCommand } from "../../../src/lock/core/command-classifier.js";

const LOCKED = ["test/a.test.ts", "test/b.test.ts", "test/helpers/arbitraries.ts"];
// Free files that are not folders, so no target is taken as "folder plus base name" (4.17).
const FREE = ["test/new.test.ts", "src/cart.ts", "out/copy.ts", "notes.txt"];

const view: CommandView = {
  lockRoot: "/proj",
  locked: new Set(LOCKED.map((p) => `/proj/${p}`)),
  ownFiles: new Set<string>(),
  dirs: new Set(["/proj/test", "/proj/test/helpers", "/proj/src", "/proj/out"]),
  resolved: new Map(),
};

const classify = (command: string) => classifyCommand(command, "/proj", view);
const any = fc.constantFrom(...LOCKED, ...FREE);
const flags = fc.subarray(["-f", "-v", "-p"]);
const copier = fc.constantFrom("cp", "ln", "install");

describe("Property 4: cp, ln and install look at the last argument only, and mv at every argument", () => {
  it("4.8 cp, ln and install with a free last argument are allowed, whatever the sources", () => {
    fc.assert(
      fc.property(
        copier,
        flags,
        fc.array(any, { minLength: 1, maxLength: 4 }),
        fc.constantFrom(...FREE),
        (program, options, sources, last) => {
          expect(classify([program, ...options, ...sources, last].join(" "))).toEqual({
            kind: "allow",
          });
        },
      ),
    );
  });

  it("4.8 cp, ln and install with a locked last argument are denied", () => {
    fc.assert(
      fc.property(
        copier,
        flags,
        fc.array(any, { minLength: 1, maxLength: 4 }),
        fc.constantFrom(...LOCKED),
        (program, options, sources, last) => {
          expect(classify([program, ...options, ...sources, last].join(" "))).toEqual({
            kind: "deny",
            category: "locked",
            path: last,
          });
        },
      ),
    );
  });

  it("4.8 the argument of -t and --target-directory is the target in the same way", () => {
    fc.assert(
      fc.property(
        copier,
        fc.constantFrom("-t ", "--target-directory=", "--target-directory "),
        any,
        fc.array(any, { minLength: 1, maxLength: 4 }),
        (program, option, target, sources) => {
          const verdict = classify(`${program} ${option}${target} ${sources.join(" ")}`);
          if (LOCKED.includes(target)) {
            expect(verdict).toEqual({ kind: "deny", category: "locked", path: target });
          } else {
            expect(verdict).toEqual({ kind: "allow" });
          }
        },
      ),
    );
  });

  it("4.8 mv is denied if and only if some argument is a Locked_File", () => {
    fc.assert(
      fc.property(fc.array(any, { minLength: 2, maxLength: 5 }), flags, (args, options) => {
        const verdict = classify(["mv", ...options, ...args].join(" "));
        const lockedArgs = args.filter((a) => LOCKED.includes(a)).sort();
        if (lockedArgs.length === 0) {
          expect(verdict).toEqual({ kind: "allow" });
        } else {
          expect(verdict).toEqual({ kind: "deny", category: "locked", path: lockedArgs[0] });
        }
      }),
    );
  });
});
