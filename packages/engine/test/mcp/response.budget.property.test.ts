// Feature: mcp-server, Property 2: Every response fits the Budget, and a cut says so. Validates: Requirements 2.1, 2.2, 3.1, 3.2, 3.3, 3.6, 6.6, 11.7, 12.10
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { capList, fitToBudget, tokenEstimate } from "../../src/mcp/response.js";

type Structured = Record<string, unknown>;

const dropLast =
  (key: string) =>
  (s: Structured): Structured | undefined => {
    const list = s[key] as unknown[];
    return list.length === 0 ? undefined : { ...s, [key]: list.slice(0, -1) };
  };
const setNull =
  (key: string) =>
  (s: Structured): Structured | undefined =>
    s[key] === null ? undefined : { ...s, [key]: null };

// A head within the caps of Requirements 6, 11 and 12 (texts of at most 300 characters), lists of
// any length with entries of any size, a source of any size, and a List_Cap per list.
const caseArb = fc.record({
  head: fc.record({
    id: fc.string({ maxLength: 200 }),
    text: fc.string({ maxLength: 300 }),
    original: fc.string({ maxLength: 300 }),
  }),
  first: fc.array(fc.string({ maxLength: 900 }), { maxLength: 30 }),
  second: fc.array(fc.record({ path: fc.string({ maxLength: 40 }), n: fc.integer() }), {
    maxLength: 30,
  }),
  code: fc.option(fc.string({ maxLength: 4000 }), { nil: null }),
  caps: fc.tuple(fc.integer({ min: 1, max: 25 }), fc.integer({ min: 1, max: 25 })),
  next: fc.string({ maxLength: 300 }),
});

type Case = typeof caseArb extends fc.Arbitrary<infer C> ? C : never;

const build = ({ head, first, second, code, caps, next }: Case) => {
  const a = capList(first, caps[0]);
  const b = capList(second, caps[1]);
  const structured: Structured = { ...head, first: a.items, second: b.items, code, next };
  return {
    fitted: fitToBudget(structured, [dropLast("second"), dropLast("first"), setNull("code")], {
      cut: a.cut || b.cut,
    }),
    a,
    b,
  };
};

describe("Property 2: the budget and the cut", () => {
  it("3.1 every response has a Token_Estimate of at most 700 and next as its last key", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { fitted } = build(c);
        expect(tokenEstimate(fitted.structured)).toBeLessThanOrEqual(700);
        expect(Object.keys(fitted.structured).at(-1)).toBe("next");
      }),
    );
  });

  it("3.2 the kept entries are a prefix of each full list, in order", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { fitted } = build(c);
        const first = fitted.structured.first as string[];
        const second = fitted.structured.second as unknown[];
        expect(first).toEqual(c.first.slice(0, first.length));
        expect(second).toEqual(c.second.slice(0, second.length));
      }),
    );
  });

  it("3.2 3.3 3.6 truncated is there exactly when an entry was left out or a value set to null", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { fitted } = build(c);
        const s = fitted.structured;
        const leftOut =
          (s.first as unknown[]).length < c.first.length ||
          (s.second as unknown[]).length < c.second.length ||
          (s.code === null && c.code !== null);
        expect(fitted.truncated).toBe(leftOut);
        expect("truncated" in s).toBe(leftOut);
        if (leftOut) expect(s.truncated).toBe(true);
      }),
    );
  });
});
