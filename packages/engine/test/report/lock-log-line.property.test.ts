// Feature: agent-guard, Property 13: Lock_Log line round trip. Validates: Requirements 10.1, 10.2, 10.5, 10.8, 10.9
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type LockLogLine,
  parseLockLogLines,
  serializeLockLogLine,
} from "../../src/report/lock-log.js";

const ACTIONS = [
  "denied",
  "asked",
  "restored",
  "changed-not-restored",
  "manifest-adopted",
  "event-not-understood",
  "launcher-failed",
  "summary",
] as const;

const hex64 = fc
  .array(fc.constantFrom(..."0123456789abcdef"), { minLength: 64, maxLength: 64 })
  .map((chars) => chars.join(""));

const isoTime = fc
  .date({
    min: new Date("2000-01-01T00:00:00.000Z"),
    max: new Date("2099-12-31T23:59:59.999Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString());

// "binary" units may take two UTF-16 code units each, so 100 units stay within 200 characters.
const reason = fc.string({ unit: "binary", minLength: 1, maxLength: 100 });

const record: fc.Arbitrary<LockLogLine> = fc.record({
  schemaVersion: fc.constant(1 as const),
  time: isoTime,
  sessionId: fc.oneof(fc.constant(""), fc.string({ minLength: 1 })),
  layer: fc.integer({ min: 1, max: 5 }),
  tool: fc.option(fc.string(), { nil: null }),
  path: fc.option(fc.string({ unit: "binary" }), { nil: null }),
  action: fc.constantFrom(...ACTIONS),
  reason,
  rejected: fc.option(hex64, { nil: null }),
});

type Breakage = { field: "action" | "layer" | "reason"; value: unknown };

const breakage: fc.Arbitrary<Breakage> = fc.oneof(
  fc
    .string({ minLength: 1 })
    .filter((s) => !(ACTIONS as readonly string[]).includes(s))
    .map((value) => ({ field: "action" as const, value })),
  fc
    .oneof(
      fc.integer({ max: 0 }),
      fc.integer({ min: 6 }),
      fc.double({ min: 1, max: 5, noNaN: true }).filter((n) => !Number.isInteger(n)),
    )
    .map((value) => ({ field: "layer" as const, value })),
  fc
    .oneof(fc.constant(""), fc.string({ minLength: 201, maxLength: 260 }))
    .map((value) => ({ field: "reason" as const, value })),
);

describe("Property 13: Lock_Log line round trip", () => {
  it("10.8 writing log records and parsing the lines returns equal records", () => {
    fc.assert(
      fc.property(fc.array(record, { minLength: 1, maxLength: 6 }), (records) => {
        const text = `${records.map(serializeLockLogLine).join("\n")}\n`;
        expect(text.split("\n")).toHaveLength(records.length + 1);
        expect(parseLockLogLines(text)).toEqual({ ok: true, value: records });
      }),
    );
  });

  it("10.9 a line with an action, layer or reason outside the schema is rejected with its line number and field", () => {
    fc.assert(
      fc.property(
        fc.array(record, { minLength: 0, maxLength: 4 }),
        record,
        breakage,
        fc.array(record, { minLength: 0, maxLength: 4 }),
        (before, target, broken, after) => {
          const bad = JSON.stringify({ ...target, [broken.field]: broken.value });
          const lines = [
            ...before.map(serializeLockLogLine),
            bad,
            ...after.map(serializeLockLogLine),
          ];
          const result = parseLockLogLines(`${lines.join("\n")}\n`);
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(result.error.line).toBe(before.length + 1);
            expect(result.error.field).toBe(broken.field);
          }
        },
      ),
    );
  });
});
