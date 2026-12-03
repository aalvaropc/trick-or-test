// Feature: agent-guard, Property 12: The Launcher maps every exit code as Requirement 13.6 says. Validates: Requirements 13.6
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { mapExitCode } from "../../launcher/lock-launch.mjs";

const NAMES = ["lock-pre-write", "lock-pre-shell", "lock-post", "lock-notice", "lock-stop"];
const PRE = new Set(["lock-pre-write", "lock-pre-shell"]);
const CODES = Array.from({ length: 256 }, (_, code) => code);

describe("Property 12: the Launcher maps every exit code as Requirement 13.6 says", () => {
  it("13.6 for all codes 0 to 255 and all five names, 0 and 2 pass through for the two PreToolUse hooks only, and every other code becomes 0", () => {
    fc.assert(
      fc.property(
        fc.shuffledSubarray(NAMES, { minLength: NAMES.length, maxLength: NAMES.length }),
        fc.shuffledSubarray(CODES, { minLength: CODES.length, maxLength: CODES.length }),
        (names, codes) => {
          for (const name of names) {
            for (const code of codes) {
              const kept = PRE.has(name) && (code === 0 || code === 2);
              expect(mapExitCode(name, code)).toBe(kept ? code : 0);
            }
          }
        },
      ),
    );
  });
});
