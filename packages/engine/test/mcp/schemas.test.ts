import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  flagTestConflictArgs,
  listSurvivorsArgs,
  parseServerArgs,
  parseToolArgs,
  runMutantsArgs,
  showMutantArgs,
  TOOL_NAMES,
  toolInputJsonSchema,
} from "../../src/mcp/schemas.js";

describe("input schemas", () => {
  it("5.1 run_mutants defaults the scope to promises", () => {
    expect(runMutantsArgs.parse({})).toEqual({ scope: "promises" });
    expect(runMutantsArgs.parse({ spec: "cart-pricing", scope: "all", since: "main" })).toEqual({
      spec: "cart-pricing",
      scope: "all",
      since: "main",
    });
  });

  it("11.1 list_survivors defaults kind to promise and limit to 10, and limit runs from 1 to 25", () => {
    expect(listSurvivorsArgs.parse({})).toEqual({ kind: "promise", limit: 10 });
    expect(listSurvivorsArgs.safeParse({ limit: 0 }).success).toBe(false);
    expect(listSurvivorsArgs.safeParse({ limit: 26 }).success).toBe(false);
    expect(listSurvivorsArgs.safeParse({ limit: 25 }).success).toBe(true);
    expect(listSurvivorsArgs.safeParse({ limit: 2.5 }).success).toBe(false);
  });

  it("5.1 a spec name is lower-case letters, digits and hyphens", () => {
    expect(runMutantsArgs.safeParse({ spec: "Cart" }).success).toBe(false);
    expect(runMutantsArgs.safeParse({ spec: "-cart" }).success).toBe(false);
    expect(runMutantsArgs.safeParse({ spec: "../x" }).success).toBe(false);
  });

  it("5.1 since rejects a leading hyphen, white space, control characters and 201 characters", () => {
    for (const since of [
      "--output=src/x.ts",
      "-p",
      "main branch",
      "a\u0001b",
      "x".repeat(201),
      "",
    ]) {
      expect(runMutantsArgs.safeParse({ scope: "all", since }).success, since).toBe(false);
    }
    for (const since of ["main", "HEAD~3", "v1.2.0", "origin/main", "x".repeat(200)]) {
      expect(runMutantsArgs.safeParse({ scope: "all", since }).success, since).toBe(true);
    }
  });

  it("13.1 flag_test_conflict: a criterion id n.m and a one-line explanation of 1 to 300 characters", () => {
    const ok = { test: "t", criterion: "4.1", explanation: "One sentence." };
    expect(flagTestConflictArgs.safeParse(ok).success).toBe(true);
    expect(flagTestConflictArgs.safeParse({ ...ok, criterion: "7" }).success).toBe(false);
    expect(flagTestConflictArgs.safeParse({ ...ok, criterion: "7.4.1" }).success).toBe(false);
    expect(flagTestConflictArgs.safeParse({ ...ok, explanation: "a\nb" }).success).toBe(false);
    expect(flagTestConflictArgs.safeParse({ ...ok, explanation: "x".repeat(301) }).success).toBe(
      false,
    );
    expect(flagTestConflictArgs.safeParse({ ...ok, test: "x".repeat(401) }).success).toBe(false);
  });

  it("12.1 show_mutant takes an id of 1 to 200 characters", () => {
    expect(showMutantArgs.safeParse({ id: "" }).success).toBe(false);
    expect(showMutantArgs.safeParse({ id: "x".repeat(201) }).success).toBe(false);
    expect(showMutantArgs.safeParse({ id: "oath-7.4-a" }).success).toBe(true);
  });

  it("3.9 14.1 no Tool takes a cursor, an offset or a path: an unknown key is refused", () => {
    expect(runMutantsArgs.safeParse({ cursor: "r1" }).success).toBe(false);
    expect(listSurvivorsArgs.safeParse({ offset: 10 }).success).toBe(false);
    expect(showMutantArgs.safeParse({ id: "x", output: "src/a.ts" }).success).toBe(false);
  });

  it("2.7 the JSON Schema of each Tool describes every argument", () => {
    expect(TOOL_NAMES).toEqual([
      "run_mutants",
      "list_survivors",
      "show_mutant",
      "flag_test_conflict",
    ]);
    for (const tool of TOOL_NAMES) {
      const schema = toolInputJsonSchema(tool) as {
        type: string;
        properties: Record<string, { description?: string }>;
      };
      expect(schema.type).toBe("object");
      for (const [name, property] of Object.entries(schema.properties)) {
        expect(property.description, `${tool}.${name}`).toBeTruthy();
      }
    }
    const required = (toolInputJsonSchema("list_survivors") as { required?: string[] }).required;
    expect(required ?? []).toEqual([]);
  });
});

describe("parseToolArgs", () => {
  it("4.1 a bad argument gives invalid-arguments with its name, the reason and a correct example", () => {
    const result = parseToolArgs("list_survivors", { limit: 99 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.isError).toBe(true);
    expect(result.error.structured.error).toMatchObject({
      code: "invalid-arguments",
      field: "limit",
    });
    expect(result.error.structured.example).toEqual({
      tool: "list_survivors",
      args: { kind: "promise", limit: 10 },
    });
  });

  it("4.1 an unknown argument is named", () => {
    const result = parseToolArgs("show_mutant", { id: "x", cursor: "c" });
    expect(!result.ok && result.error.structured.error).toMatchObject({
      code: "invalid-arguments",
      field: "cursor",
      message: "Unknown argument 'cursor'.",
    });
  });

  it("5.3 since with the scope promises is refused with an example of the scope all", () => {
    const result = parseToolArgs("run_mutants", { since: "main" });
    expect(!result.ok && result.error.structured.error).toEqual({
      code: "invalid-arguments",
      field: "since",
      message:
        "since restricts mechanical mutants, so it needs scope all: the engine refuses --since with --scope spec-only.",
    });
    expect(!result.ok && result.error.structured.example).toEqual({
      tool: "run_mutants",
      args: { scope: "all", since: "main" },
    });
  });

  it("4.1 no arguments at all are the defaults", () => {
    expect(parseToolArgs("run_mutants", undefined)).toEqual({
      ok: true,
      value: { scope: "promises" },
    });
  });
});

describe("parseServerArgs", () => {
  it("1.3 --project and --spec, both optional", () => {
    expect(parseServerArgs([])).toEqual({ ok: true, value: {} });
    expect(parseServerArgs(["--project", "examples/pricing", "--spec", "cart-pricing"])).toEqual({
      ok: true,
      value: { project: "examples/pricing", spec: "cart-pricing" },
    });
  });

  it("1.6 an unknown argument or a missing value is an error that names it", () => {
    expect(parseServerArgs(["--verbose"])).toEqual({
      ok: false,
      error: "trickortest: unknown argument --verbose",
    });
    expect(parseServerArgs(["--project"])).toEqual({
      ok: false,
      error: "trickortest: the argument --project needs a value",
    });
    expect(parseServerArgs(["--spec", "--project"])).toEqual({
      ok: false,
      error: "trickortest: the argument --spec needs a value",
    });
  });

  it("4.1 the schemas are plain zod schemas", () => {
    expect(runMutantsArgs).toBeInstanceOf(z.ZodObject);
  });
});
