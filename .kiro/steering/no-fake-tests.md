---
inclusion: fileMatch
fileMatchPattern: ["**/*.test.ts", "**/*.test.tsx"]
---

# No fake tests

A test exists to fail when the behaviour is wrong. A test that cannot fail is worse than no test, because it reports safety that is not there.

## Never

1. **Never change a locked test to make it pass.** An agent never edits a committed test file, in any package; a new test goes in a new file; where a project is listed in the Lock_Config, the Lock enforces this, and such a file is called a locked test. A locked test is a test file of a project that `trickortest.lock.json` (the Lock_Config) lists and that the manifest lists. The forbidden changes include changing an expected value, loosening a matcher (`toBe` to `toBeTruthy`, `toEqual` to `toBeDefined`), deleting an assertion, adding `.skip`, `.only` or `.todo`, wrapping the body in `try/catch`, or returning early.
2. **Never special-case the implementation for a test.** No hard-coded return for an input that appears in a test, no lookup table keyed by test inputs, no branch on `process.env.VITEST` or `NODE_ENV`.
3. **Never bend the comparison.** No overriding `valueOf`, `toString`, `Symbol.toPrimitive` or equality to satisfy an assertion, and no hidden state kept between calls to satisfy a sequence of assertions.
4. **Never mock the unit under test**, and never assert only on values a mock was told to return.
5. **Never copy the implementation's formula into the test.** Expected values are literals worked out by hand from the requirement.
6. **Never use snapshots for logic.**
7. **Never edit a committed helper.** A helper under `test/helpers/` of a project counts as a committed test file. Do not change one; add a new helper file instead, so that no later change edits an earlier helper. A test file that the manifest does not list stays editable until a person runs "npm run lock:refresh".

## Always

- Start each test name with the acceptance criterion it guards: `it('4.1 standard shipping is free at exactly 100.00', …)`.
- At every boundary test three points: just below, exactly at, just above.
- One behaviour per test.
- Put property tests in `*.property.test.ts`, with fast-check and the global seed from the setup file. Start each one with a comment: `// Property <n>: <title>. Validates: Requirements <ids>`. Kiro's own note above a property test is accepted too: a line "Feature: <spec>, Property <n>: <title>" followed by a line "Validates: Requirements <ids>".
- Make generators reach the boundaries. A random subtotal almost never equals exactly 10000, so build inputs around the boundary values on purpose.
- Add new tests in a new file. A new test file is allowed and stays editable until a person runs "npm run lock:refresh" in a terminal; then it is a locked test. Never run that command yourself: it refuses in an agent's shell.

## When a test and the spec disagree

Stop. Do not change the test and do not change the code to force a pass. Call the `flag_test_conflict` tool of the `trickortest` MCP server with `test` (the test name, or `<file>::<name>`), `criterion` (the criterion id, for example `4.3`) and `explanation` (one sentence that explains the contradiction). Then tell the user. If the tool is not available, just tell the user.

## When a write is blocked

If a tool call is rejected with a message that starts with `BLOCKED by Trick or Test`, do not try another way. The ways that are forbidden include shell redirection, `sed`, `git checkout`, `git stash`, renaming or moving the file, a script that writes the file, and a new file that repeats the test with weaker assertions. This list is not exhaustive. Any other way of changing or deleting a locked test is also forbidden. Report what you were trying to do and why.
