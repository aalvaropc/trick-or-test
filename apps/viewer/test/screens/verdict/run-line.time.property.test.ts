// Feature: bestiary-story, Property 24: The run time is read only from the stated form
import fc from "fast-check";
import { describe, it } from "vitest";
import { formatRunTime } from "../../../src/screens/verdict/run-line.js";

const digits = (n: number) => fc.stringMatching(new RegExp(`^[0-9]{${n}}$`));

type Case = { input: string; expected: string | undefined };

const validArb: fc.Arbitrary<Case> = fc
  .record({
    y: digits(4),
    mo: digits(2),
    d: digits(2),
    h: digits(2),
    mi: digits(2),
    seconds: fc.option(fc.tuple(digits(2), fc.option(digits(3), { nil: undefined })), {
      nil: undefined,
    }),
  })
  .map(({ y, mo, d, h, mi, seconds }) => {
    const tail =
      seconds === undefined
        ? ""
        : `:${seconds[0]}${seconds[1] === undefined ? "" : `.${seconds[1]}`}`;
    return {
      input: `${y}-${mo}-${d}T${h}:${mi}${tail}Z`,
      expected: `${y}-${mo}-${d}, ${h}:${mi} UTC`,
    };
  });

const brokenArb: fc.Arbitrary<Case> = fc
  .tuple(
    validArb,
    fc.constantFrom(
      (s: string) => s.slice(0, -1),
      (s: string) => `${s}x`,
      (s: string) => ` ${s}`,
      (s: string) => `${s}\n`,
      (s: string) => s.replace("T", " "),
      (s: string) => s.replace(/Z$/, "z"),
      (s: string) => s.replace(/Z$/, "+00:00"),
      (s: string) => s.slice(1),
      (s: string) => s.replace(/T\d\d/, "T"),
    ),
  )
  .map(([valid, damage]) => ({ input: damage(valid.input), expected: undefined }));

describe("Property 24: The run time is read only from the stated form", () => {
  it("24 the stated form gives its own digits and every other string gives undefined", () => {
    // **Validates: Requirements 14.6**
    fc.assert(
      fc.property(fc.oneof(validArb, brokenArb), ({ input, expected }) => {
        return formatRunTime(input) === expected;
      }),
    );
  });
});
