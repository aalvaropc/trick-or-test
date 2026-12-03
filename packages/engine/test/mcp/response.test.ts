import { describe, expect, it } from "vitest";
import {
  capList,
  ERROR_CODES,
  fitToBudget,
  guidingError,
  textLine,
  tokenEstimate,
  toolResult,
} from "../../src/mcp/response.js";
import { parseToolArgs, TOOL_NAMES } from "../../src/mcp/schemas.js";
import { RULES_MECHANICAL, RULES_SPEC, toolExample } from "../../src/mcp/texts.js";

describe("tokenEstimate", () => {
  it("2.1 characters of the JSON text divided by 4, rounded up", () => {
    expect(tokenEstimate({})).toBe(1);
    expect(tokenEstimate({ a: "12345" })).toBe(4); // {"a":"12345"} has 13 characters
    expect(tokenEstimate({ a: "1234" })).toBe(3); // {"a":"1234"} has 12 characters
  });
});

describe("toolResult", () => {
  it("2.2 next is the last key", () => {
    const result = toolResult({ next: "Do it.", a: 1, b: 2 }, "Done. Next: Do it.");
    expect(Object.keys(result.structured)).toEqual(["a", "b", "next"]);
    expect(result.isError).toBe(false);
  });

  it("2.1 a Text_Line with a line feed or of 401 characters is refused", () => {
    expect(() => toolResult({ next: "n" }, "a\nb")).toThrow();
    expect(() => toolResult({ next: "n" }, "x".repeat(401))).toThrow();
    expect(() => toolResult({ next: "n" }, "x".repeat(400))).not.toThrow();
  });

  it("2.2 a missing next or a next of 301 characters is refused", () => {
    expect(() => toolResult({ a: 1 }, "t")).toThrow();
    expect(() => toolResult({ next: "x".repeat(301) }, "t")).toThrow();
  });
});

describe("textLine", () => {
  it("2.1 the summary, then the Next_Step; a long summary is cut and the Next_Step kept whole", () => {
    expect(textLine("3 survivors.", "Call x.")).toBe("3 survivors. Next: Call x.");
    const line = textLine("s".repeat(500), "Call show_mutant.");
    expect(line).toHaveLength(400);
    expect(line.endsWith(" Next: Call show_mutant.")).toBe(true);
  });
});

describe("capList", () => {
  it("3.2 fewer, equal and more entries than the cap", () => {
    expect(capList([1, 2], 3)).toEqual({ items: [1, 2], cut: false });
    expect(capList([1, 2, 3], 3)).toEqual({ items: [1, 2, 3], cut: false });
    expect(capList([1, 2, 3, 4], 3)).toEqual({ items: [1, 2, 3], cut: true });
  });
});

describe("fitToBudget", () => {
  const dropLast =
    (key: string) =>
    (s: Record<string, unknown>): Record<string, unknown> | undefined => {
      const list = s[key] as unknown[];
      return list.length === 0 ? undefined : { ...s, [key]: list.slice(0, -1) };
    };

  it("3.3 a response within the Budget is kept, without truncated", () => {
    const fitted = fitToBudget({ a: [1, 2], next: "n" }, [dropLast("a")]);
    expect(fitted).toEqual({ structured: { a: [1, 2], next: "n" }, truncated: false });
  });

  it("3.2 a response over the Budget drops entries in the order of the droppers and says truncated", () => {
    const big = "x".repeat(1000);
    const fitted = fitToBudget({ a: [big, big, big], b: [big, big, big, big], next: "n" }, [
      dropLast("b"),
      dropLast("a"),
    ]);
    expect(fitted.truncated).toBe(true);
    expect(fitted.structured.b).toEqual([]);
    expect((fitted.structured.a as string[]).length).toBe(2);
    expect(Object.keys(fitted.structured)).toEqual(["a", "b", "truncated", "next"]);
    expect(tokenEstimate(fitted.structured)).toBeLessThanOrEqual(700);
  });

  it("3.2 a cut made earlier by a List_Cap is kept as truncated", () => {
    expect(fitToBudget({ a: [1], next: "n" }, [], { cut: true })).toEqual({
      structured: { a: [1], truncated: true, next: "n" },
      truncated: true,
    });
  });
});

describe("guidingError", () => {
  it("4.2 the shape of every Guiding_Error, for each code", () => {
    expect(ERROR_CODES).toEqual([
      "invalid-arguments",
      "project-not-found",
      "unknown-spec",
      "unknown-mutant",
      "unknown-criterion",
      "unknown-test",
      "no-run",
      "busy",
      "locked-files-changed",
      "baseline-failed",
      "timed-out",
      "engine-failed",
      "run-files-invalid",
      "internal-error",
    ]);
    for (const code of ERROR_CODES) {
      const result = guidingError(code, "What was wrong.", { next: "Do this." });
      expect(result.isError).toBe(true);
      expect(result.structured).toEqual({
        error: { code, message: "What was wrong." },
        next: "Do this.",
      });
      expect(result.text).toBe(`${code}: What was wrong. Next: Do this.`);
    }
  });

  it("4.2 a field, an example and the fields of the error come before next", () => {
    const result = guidingError("unknown-test", "Unknown test 'x'.", {
      field: "test",
      example: { tool: "list_survivors", args: { kind: "promise" } },
      extra: { knownFiles: ["test/a.test.ts"] },
      next: "Call it.",
    });
    expect(Object.keys(result.structured)).toEqual(["error", "example", "knownFiles", "next"]);
    expect(result.structured.error).toEqual({
      code: "unknown-test",
      message: "Unknown test 'x'.",
      field: "test",
    });
  });

  it("4.1 the example of each Tool parses with its own schema", () => {
    for (const tool of TOOL_NAMES) {
      const example = toolExample(tool);
      expect(example.tool).toBe(tool);
      expect(parseToolArgs(tool, example.args).ok, tool).toBe(true);
    }
  });
});

describe("fixed texts", () => {
  it("12.8 12.9 the rules of a spec mutant and of a mechanical mutant", () => {
    expect(RULES_SPEC).toEqual([
      "Add a new test file. Locked tests cannot be edited.",
      "Then generalise it to a property whose generator reaches this input.",
    ]);
    expect(RULES_MECHANICAL).toEqual([
      "Add a new test file. Locked tests cannot be edited.",
      "A mechanical mutant has no witness: choose the input yourself, and test only behaviour that the spec demands.",
    ]);
  });
});
