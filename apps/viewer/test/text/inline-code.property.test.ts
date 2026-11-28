// Feature: bestiary-viewer, Property R1: Backtick splitting round-trips
import fc from "fast-check";
import { describe, it } from "vitest";
import { joinInlineCode, splitInlineCode } from "../../src/text/inline-code";

const backtickBiased = fc
  .array(fc.oneof(fc.constant("`"), fc.string(), fc.constantFrom("``", "`a`", "<b>", "**x**")), {
    maxLength: 12,
  })
  .map((pieces) => pieces.join(""));

describe("inline code round trip", () => {
  it("15.13 joining the split parts gives back the original text", () => {
    // **Validates: Requirements 15.13**
    fc.assert(
      fc.property(fc.oneof(backtickBiased, fc.string()), (text) => {
        return joinInlineCode(splitInlineCode(text)) === text;
      }),
    );
  });
});
