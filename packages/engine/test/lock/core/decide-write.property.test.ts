// Feature: agent-guard, Property 2: A write is denied if and only if some path candidate is protected. Validates: Requirements 3.1, 3.2, 3.8, 3.10, 3.11, 3.13, 9.1, 9.5, 9.15
import { createHash } from "node:crypto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decideWrite, type WriteContext } from "../../../src/lock/core/decide-write.js";
import { WRITE_TOOLS } from "../../../src/lock/core/known-tools.js";

// Paths whose category does not depend on the Manifest. The package.json rule (3.5 to 3.7) is
// covered by the example tests; no generated value names a package.json.
const LOCK_FOLDER = [".trickortest", ".trickortest/lock"];
const OWN = [
  ".kiro/hooks/lock-stop.json",
  ".kiro/hooks/new-hook.json",
  "trickortest.lock.json",
  "trickortest.manifest.json",
  ".trickortest/lock/store/abc",
  "packages/engine/launcher/lock-launch.mjs",
];
const TESTS = [
  "test/a.test.ts",
  "test/b.test.ts",
  "test/helpers/arbitraries.ts",
  "vitest.config.ts",
];
const FREE = ["src/cart.ts", ".trickortest/x", "test/new.test.ts", "README.md"];
const POOL = [...LOCK_FOLDER, ...OWN, ...TESTS, ...FREE];

const CONTENT_FIELDS = ["text", "oldStr", "newStr", "prompt", "description", "explanation"];
const FIELDS = [
  "path",
  "sourcePath",
  "destinationPath",
  "targetFile",
  "target",
  "file",
  ...CONTENT_FIELDS,
];

type Value =
  | { readonly kind: "path"; readonly relative: string; readonly text: string }
  | { readonly kind: "other"; readonly raw: unknown };

const pathValue: fc.Arbitrary<Value> = fc
  .tuple(fc.constantFrom(...POOL), fc.boolean())
  .map(([relative, absolute]) => ({
    kind: "path",
    relative,
    text: absolute ? `/proj/${relative}` : relative,
  }));

const otherValue: fc.Arbitrary<Value> = fc
  .tuple(
    fc.constantFrom(...POOL),
    fc.constantFrom(
      "line feed",
      "nul",
      "long",
      "number",
      "boolean",
      "null",
      "object",
      "array",
      "empty",
    ),
  )
  .map(([relative, form]): Value => {
    switch (form) {
      case "line feed":
        return { kind: "other", raw: `x\n${relative}` };
      case "nul":
        return { kind: "other", raw: `x\u0000${relative}` };
      case "long":
        return { kind: "other", raw: `${"x/".repeat(2048)}${relative}` };
      case "number":
        return { kind: "other", raw: 7 };
      case "boolean":
        return { kind: "other", raw: true };
      case "null":
        return { kind: "other", raw: null };
      case "object":
        return { kind: "other", raw: { path: relative } };
      case "array":
        return { kind: "other", raw: [relative] };
      default:
        return { kind: "other", raw: "" };
    }
  });

const entries = fc.uniqueArray(
  fc.tuple(fc.constantFrom(...FIELDS), fc.oneof(pathValue, otherValue)),
  {
    maxLength: 6,
    selector: ([field]) => field,
  },
);

const sha256 = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

const contextOf = (
  tool: (typeof WRITE_TOOLS)[number],
  toolInput: Record<string, unknown>,
  locked: readonly string[],
): WriteContext => ({
  tool,
  toolInput,
  cwd: "/proj",
  view: {
    lockRoot: "/proj",
    locked: new Set(locked.map((p) => `/proj/${p}`)),
    ownFiles: new Set(["/proj/packages/engine/launcher/lock-launch.mjs"]),
  },
  resolved: new Map(),
  blocked: undefined,
  packageJsons: [],
  sha256,
});

const rank = (relative: string, locked: readonly string[]): number | undefined => {
  if (LOCK_FOLDER.includes(relative)) return 0;
  if (OWN.includes(relative)) return 1;
  if (locked.includes(relative)) return 2;
  return undefined;
};

describe("Property 2: a write is denied if and only if some path candidate is protected", () => {
  it("3.10 the decision follows the path candidates only, and names the strongest protection", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...WRITE_TOOLS),
        entries,
        fc.subarray(TESTS),
        (tool, pairs, locked) => {
          const toolInput = Object.fromEntries(
            pairs.map(([field, value]) => [field, value.kind === "path" ? value.text : value.raw]),
          );
          const candidates = pairs.flatMap(([field, value]) =>
            value.kind === "path" && !CONTENT_FIELDS.includes(field) ? [value.relative] : [],
          );
          const ranks = candidates
            .map((relative) => ({ relative, rank: rank(relative, locked) }))
            .filter((c): c is { relative: string; rank: number } => c.rank !== undefined)
            .sort((a, b) => a.rank - b.rank || (a.relative < b.relative ? -1 : 1));

          const decision = decideWrite(contextOf(tool, toolInput, locked));

          if (candidates.length === 0) {
            expect(decision).toEqual({ kind: "not-understood" });
          } else if (ranks.length === 0) {
            expect(decision).toEqual({ kind: "allow" });
          } else {
            const first = ranks[0] as { relative: string; rank: number };
            expect(decision.kind).toBe("deny");
            if (decision.kind !== "deny") return;
            expect(decision.path).toBe(first.relative);
            const opening = [
              `BLOCKED by Trick or Test: ${first.relative} would delete the folder .trickortest/lock/`,
              `BLOCKED by Trick or Test: ${first.relative} belongs to the lock,`,
              `BLOCKED by Trick or Test: ${first.relative} is a locked file,`,
            ][first.rank] as string;
            expect(decision.message.startsWith(opening)).toBe(true);
          }
        },
      ),
    );
  });

  it("3.11 a value in a content field, or one that is not a path, never changes the decision", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...WRITE_TOOLS),
        entries,
        fc.subarray(TESTS),
        (tool, pairs, locked) => {
          const all = Object.fromEntries(
            pairs.map(([field, value]) => [field, value.kind === "path" ? value.text : value.raw]),
          );
          const pathsOnly = Object.fromEntries(
            pairs.flatMap(([field, value]) =>
              value.kind === "path" && !CONTENT_FIELDS.includes(field) ? [[field, value.text]] : [],
            ),
          );
          expect(decideWrite(contextOf(tool, all, locked))).toEqual(
            decideWrite(contextOf(tool, pathsOnly, locked)),
          );
        },
      ),
    );
  });
});
