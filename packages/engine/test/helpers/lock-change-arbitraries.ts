// Generators of locked states and of changes to them, shared by the property tests of
// Compare_And_Restore (agent-guard Properties 7, 8 and 9), and the code that applies a change.
import { mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import fc from "fast-check";
import { type LockedState, packageJsonText, writeAt } from "./lock-decoy-state.js";

/** The project whose `scripts.test` value is locked, at the root of the Decoy. */
export const PROJECT = ".";

export type Change =
  | { readonly kind: "edit"; readonly path: string; readonly text: string }
  | { readonly kind: "delete"; readonly path: string }
  | { readonly kind: "link"; readonly path: string; readonly target: string }
  | { readonly kind: "directory"; readonly path: string; readonly inner: string }
  | { readonly kind: "unlisted"; readonly path: string; readonly text: string }
  | { readonly kind: "test-script"; readonly value: string | undefined };

export interface Scenario {
  readonly state: LockedState;
  readonly changes: readonly Change[];
}

const name = fc.stringMatching(/^[a-d]{1,3}$/);
const content = fc.string({ maxLength: 24 });

/**
 * A locked state: test files at the top of `test/`, helpers in `test/helpers/`, hook files in
 * `.kiro/hooks/`, and maybe a locked `scripts.test`. File names never collide.
 */
export const lockedStateArb: fc.Arbitrary<LockedState> = fc
  .record({
    tests: fc.uniqueArray(name, { minLength: 1, maxLength: 4 }),
    helpers: fc.uniqueArray(name, { maxLength: 2 }),
    hooks: fc.uniqueArray(name, { maxLength: 2 }),
    texts: fc.array(content, { minLength: 8, maxLength: 8 }),
    testScript: fc.option(fc.string({ minLength: 1, maxLength: 12 }), { nil: undefined }),
  })
  .map(({ tests, helpers, hooks, texts, testScript }) => {
    const paths = [
      ...tests.map((n) => `test/${n}.test.ts`),
      ...helpers.map((n) => `test/helpers/${n}.ts`),
      ...hooks.map((n) => `.kiro/hooks/${n}.json`),
    ];
    const files = Object.fromEntries(paths.map((p, i) => [p, texts[i % texts.length] ?? ""]));
    return testScript === undefined ? { files } : { files, testScripts: { [PROJECT]: testScript } };
  });

const changeOf = (path: string): fc.Arbitrary<Change | undefined> =>
  fc.oneof(
    fc.constant(undefined),
    content.map((text): Change => ({ kind: "edit", path, text })),
    fc.constant<Change>({ kind: "delete", path }),
    name.map((target): Change => ({ kind: "link", path, target: `${target}.elsewhere` })),
    content.map((inner): Change => ({ kind: "directory", path, inner })),
  );

/** A locked state and a set of changes to it: one or none per file, unlisted hook files, scripts.test. */
export const scenarioArb: fc.Arbitrary<Scenario> = lockedStateArb.chain((state) =>
  fc
    .record({
      perFile: fc.tuple(...Object.keys(state.files).map(changeOf)),
      unlisted: fc.uniqueArray(name, { maxLength: 2 }),
      unlistedText: content,
      testScript: fc.oneof(
        fc.constant<"keep">("keep"),
        fc.option(fc.string({ maxLength: 12 }), { nil: undefined }),
      ),
    })
    .map(({ perFile, unlisted, unlistedText, testScript }) => {
      const changes: Change[] = perFile.filter((c): c is Change => c !== undefined);
      for (const n of unlisted) {
        changes.push({ kind: "unlisted", path: `.kiro/hooks/x-${n}.json`, text: unlistedText });
      }
      if (state.testScripts !== undefined && testScript !== "keep") {
        changes.push({ kind: "test-script", value: testScript });
      }
      return { state, changes };
    }),
);

/** Carries out one change in the folder, as an agent or a person might. */
export const applyChange = (root: string, change: Change): void => {
  switch (change.kind) {
    case "edit":
    case "unlisted":
      writeAt(root, change.path, change.text);
      return;
    case "delete":
      unlinkSync(join(root, change.path));
      return;
    case "link":
      unlinkSync(join(root, change.path));
      symlinkSync(change.target, join(root, change.path));
      return;
    case "directory":
      rmSync(join(root, change.path), { force: true });
      mkdirSync(join(root, change.path), { recursive: true });
      writeFileSync(join(root, change.path, "inner.txt"), change.inner);
      return;
    case "test-script":
      mkdirSync(dirname(join(root, PROJECT, "package.json")), { recursive: true });
      writeFileSync(join(root, PROJECT, "package.json"), packageJsonText(change.value));
      return;
  }
};
