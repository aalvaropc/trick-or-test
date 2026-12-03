// Feature: agent-guard, Property 1: Closure determinism. Validates: Requirements 1.11
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildClosure, type ClosureInput } from "../../../src/lock/core/closure.js";

const segment = fc.constantFrom(
  "a",
  "b",
  "c",
  "helpers",
  "fixtures",
  "x.test.ts",
  "y.ts",
  "z.json",
);
const subPath = fc.array(segment, { minLength: 1, maxLength: 3 }).map((parts) => parts.join("/"));

interface Tree {
  readonly testFiles: readonly string[];
  readonly specFiles: readonly string[];
  readonly projectFiles: readonly string[];
  readonly extraFiles: readonly string[];
  readonly hookFiles: readonly string[];
  readonly testScript: string | undefined;
}

const tree: fc.Arbitrary<Tree> = fc.record({
  testFiles: fc.array(
    subPath.map((p) => `examples/pricing/test/${p}`),
    { maxLength: 8 },
  ),
  specFiles: fc.array(
    subPath.map((p) => `examples/pricing/spec/${p}`),
    { maxLength: 4 },
  ),
  projectFiles: fc.array(
    fc
      .oneof(
        fc.constantFrom("vitest.config.ts", "vitest.config.mts", "vitest.workspace.ts", "src/a.ts"),
        subPath,
      )
      .map((p) => `examples/pricing/${p}`),
    { maxLength: 6 },
  ),
  extraFiles: fc.array(
    fc.oneof(
      subPath.map((p) => `packages/${p}`),
      subPath.map((p) => `../shared/${p}`),
    ),
    { maxLength: 3 },
  ),
  hookFiles: fc.array(
    subPath.map((p) => `.kiro/hooks/${p}`),
    { maxLength: 3 },
  ),
  testScript: fc.option(fc.constantFrom("vitest run", "vitest"), { nil: undefined }),
});

/** One input for the tree, with every list in the order that `order` gives. */
const inputOf = (t: Tree, order: <T>(items: readonly T[]) => T[]): ClosureInput => ({
  lockRoot: "/proj",
  lockedFolderFiles: order(t.hookFiles),
  projects: [
    {
      project: { path: "examples/pricing", testFolders: ["test", "spec"], files: [] },
      testFolderEntries: new Map(
        order([
          ["examples/pricing/test", order(t.testFiles)] as const,
          ["examples/pricing/spec", order(t.specFiles)] as const,
        ]),
      ),
      projectFiles: order(t.projectFiles),
      extraFiles: order(t.extraFiles),
      packageJsonTestScript: t.testScript,
    },
  ],
});

describe("Property 1: Closure determinism", () => {
  it("1.11 two builds of the same tree give the same sorted list, whatever order the shell found the files in", () => {
    fc.assert(
      fc.property(tree, fc.integer(), (t, salt) => {
        const asFound = <T>(items: readonly T[]): T[] => [...items];
        const shuffled = <T>(items: readonly T[]): T[] =>
          items
            .map((item, index) => ({ item, key: (index * 2654435761 + salt) % 1000003 }))
            .sort((a, b) => a.key - b.key)
            .map(({ item }) => item);

        const first = buildClosure(inputOf(t, asFound));
        const second = buildClosure(inputOf(t, asFound));
        const third = buildClosure(inputOf(t, shuffled));

        expect(second).toEqual(first);
        expect(third).toEqual(first);
        expect([...first].sort()).toEqual(first);
        expect(new Set(first).size).toBe(first.length);
      }),
    );
  });
});
