// Feature: agent-guard, Property 10: The notice lists every restored path once, in order, and names no tool. Validates: Requirements 7.5, 7.7, 9.3, 9.8
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { KNOWN_TOOLS } from "../../../src/lock/core/known-tools.js";
import { mergeNotice, type NoticeEntry, takeNotice } from "../../../src/lock/core/notice.js";

const hex64 = fc
  .array(fc.constantFrom(..."0123456789abcdef"), { minLength: 64, maxLength: 64 })
  .map((chars) => chars.join(""));

// Path segments from a small alphabet, so no generated path spells a tool name by chance.
const segment = fc
  .array(fc.constantFrom(..."abcd0123-."), { minLength: 1, maxLength: 6 })
  .map((chars) => chars.join(""))
  .filter((s) => s !== "." && s !== "..");
const path = fc.array(segment, { minLength: 1, maxLength: 3 }).map((parts) => parts.join("/"));

const entry: fc.Arbitrary<NoticeEntry> = fc.oneof(
  fc.record({ path, rejected: hex64, quarantined: fc.constant(false) }),
  fc.record({ path, rejected: hex64, quarantined: fc.constant(true) }),
  fc.record({ path, rejected: fc.constant(null), quarantined: fc.constant(false) }),
);

const HEAD =
  "TRICK OR TEST NOTICE: the lock restored these locked files to the content recorded in the manifest:";

const expectedLine = (e: NoticeEntry): string => {
  if (e.rejected === null) return `- ${e.path}`;
  if (e.quarantined) {
    const name = e.path.slice(e.path.lastIndexOf("/") + 1);
    return `- ${e.path} (the file was moved to .trickortest/lock/quarantine/${e.rejected}-${name})`;
  }
  return `- ${e.path} (the content that was found is kept in .trickortest/lock/rejected/${e.rejected})`;
};

describe("Property 10: the notice lists every restored path once, in order, and names no tool", () => {
  it("7.7 any number of merges lists each restored path once, ascending, in the line form of its kind", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(entry, { maxLength: 5 }), { minLength: 1, maxLength: 5 }),
        (batches) => {
          const pending = batches.reduce<readonly NoticeEntry[]>(
            (acc, batch) => mergeNotice(acc, batch),
            [],
          );
          const latest = new Map<string, NoticeEntry>();
          for (const batch of batches) for (const e of batch) latest.set(e.path, e);
          const paths = [...latest.keys()].sort();

          const delivery = takeNotice(pending);
          if (paths.length === 0) {
            expect(delivery.text).toBeUndefined();
            return;
          }
          const lines = (delivery.text ?? "").split("\n");
          expect(lines[0]).toBe(HEAD);
          const pathLines = lines.slice(1, -1);
          expect(pathLines).toEqual(paths.map((p) => expectedLine(latest.get(p) as NoticeEntry)));
        },
      ),
    );
  });

  it("9.8 the notice names no Known_Tool and no MCP tool", () => {
    fc.assert(
      fc.property(fc.array(entry, { minLength: 1, maxLength: 8 }), (entries) => {
        const text = takeNotice(mergeNotice([], entries)).text ?? "";
        for (const tool of KNOWN_TOOLS) expect(text).not.toContain(tool);
        expect(text).not.toContain("flag_test_conflict");
        expect(text.replaceAll(".trickortest/lock/", "")).not.toContain("trickortest");
      }),
    );
  });

  it("7.5 a notice is delivered once", () => {
    fc.assert(
      fc.property(fc.array(entry, { minLength: 1, maxLength: 8 }), (entries) => {
        const first = takeNotice(mergeNotice([], entries));
        expect(first.text).toBeDefined();
        const second = takeNotice(first.pending);
        expect(second.text).toBeUndefined();
      }),
    );
  });
});
