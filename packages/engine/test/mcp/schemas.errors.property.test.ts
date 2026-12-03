// Feature: mcp-server, Property 7: Every argument error guides to a correct call. Validates: Requirements 4.1, 4.2, 4.6
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseToolArgs, TOOL_NAMES, type ToolName, toolArgsSchema } from "../../src/mcp/schemas.js";

// Bad values: wrong types, unknown keys, out-of-range numbers and strings that break a pattern.
const badValue = fc.oneof(
  fc.anything(),
  fc.constantFrom(0, 26, -1, 2.5, "", "-x", "a b", "x".repeat(450), "7", "7.4.1", "Upper"),
);
const argsArb = (tool: ToolName) =>
  fc
    .oneof(
      fc.anything(),
      fc.dictionary(
        fc.constantFrom(
          "spec",
          "scope",
          "since",
          "kind",
          "limit",
          "id",
          "test",
          "criterion",
          "explanation",
          "cursor",
          "path",
        ),
        badValue,
      ),
    )
    .filter((raw) => raw !== undefined && !toolArgsSchema(tool).safeParse(raw).success);

describe("Property 7: argument errors guide to a correct call", () => {
  it("4.6 every argument value that the schema refuses gives invalid-arguments with a field and a parsing example", () => {
    for (const tool of TOOL_NAMES) {
      fc.assert(
        fc.property(argsArb(tool), (raw) => {
          const result = parseToolArgs(tool, raw);
          expect(result.ok).toBe(false);
          if (result.ok) return;
          const { error, example, next } = result.error.structured as {
            error: { code: string; field: string; message: string };
            example: { tool: string; args: unknown };
            next: string;
          };
          expect(result.error.isError).toBe(true);
          expect(error.code).toBe("invalid-arguments");
          expect(error.field.length).toBeGreaterThan(0);
          expect(error.message.length).toBeGreaterThan(0);
          expect(example.tool).toBe(tool);
          expect(toolArgsSchema(tool).safeParse(example.args).success).toBe(true);
          expect(next.length).toBeGreaterThan(0);
        }),
      );
    }
  });
});
