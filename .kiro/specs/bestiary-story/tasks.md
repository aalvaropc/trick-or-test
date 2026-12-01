# Implementation Plan: Bestiary Story

## Overview

The plan has two groups, each delivered as one pull request that leaves the site working. Group 1 (tasks 1 to 8) replaces the Landing_Screen with the Replay, adds the Story_File and composes the page as Requirement 12 states (tasks 7.5 to 7.12). Group 2 (tasks 9 to 13) adds IBM Plex Sans and confines the amber colour token to the Lock_Log. Every task is required, including every property test. The agent never merges a pull request, and the owner takes the screenshots and compares them with the mockups in `.trickortest/mockups/`.

Decisions already taken, which no task reopens: the Story_File is `apps/viewer/data/story.json`, imported at build time as typed data; the viewer gets no schema library and no `zod`; the page makes no network request for a story file; this spec changes no file outside `apps/viewer`, `.kiro/specs/bestiary-story` and `.kiro/steering/bestiary.md`, except the root `package-lock.json`, which changes only through `npm install` (Requirement 10, criterion 10).

Conventions for every task:

- Work in the order of the numbers. Write the tests of a task first (they fail for the right reason), then make the smallest change that passes them, then run the task's `_Validation:` command and `npm run check`. A task is done only when both pass.
- A property test is written in the task that writes the code it checks, in its own `*.property.test.ts` file, and is required, never optional.
- One commit per task, made after the task is marked `[x]` in this file. The three spec documents (`requirements.md`, `design.md`, `tasks.md`) are never staged or committed by any task: stage only the files the task names. Checkpoints (tasks 8 and 12) change no tracked file and make no commit.
- Commit with the agent author suffix and a Conventional Commit message in the imperative, scope `viewer`, `deps`, `docs` or `repo`. Write the command as one chain, with every path written out:

  `git add <path> <path> && git commit --author="$(git config user.name) (Kiro) <$(git config user.email)>" -m "<subject>" -m "<body>"`.

  Use no shell variable for the paths (no `F="..."`, no `$F`). Remove a scratch file in a command of its own, before the commit, never in the same command. Never use `--no-verify`. Add no attribution trailer.
- Create and edit every file with the file editing tools, never through shell commands. Use the shell only to run commands.
- Scratch files, probes and captured output go under `.trickortest/` and are removed when the task ends.
- No absolute machine path in code, tests, docs or commit messages.
- New tests go in new files. Example tests are `*.test.ts` or `*.test.tsx`. Property tests are `*.property.test.ts`, never mixed with example tests, start with the header `// Feature: bestiary-story, Property <n>: <title>` and use the shared fast-check setup (`apps/viewer/test/setup.ts`). No test passes its own seed.
- A test name starts with the criterion id it guards, in this spec's numbering, for example `it("3.3 K equal to 0 reads all pass while it is in place", ...)`. A criterion of the earlier spec is written in full, for example "bestiary-viewer 13.7".
- Run viewer tests with `npm test -w trick-or-test-viewer -- <path>`.
- Sealed tests: every committed test outside the five retired files stays untouched (Requirement 11, criterion 4). If a sealed test fails at any task, stop, name the test and the task, change nothing, and report to the owner. Do not edit the test and do not bend the code to dodge it.
- Never edit `reports/`, `apps/viewer/public/demo/before`, `apps/viewer/public/demo/after` or `package-lock.json` by hand. `package-lock.json` changes only through `npm install`.
- No literal `http://` or `https://` address in `apps/viewer/src` or `apps/viewer/index.html`, no new colour outside `tokens.css`, no new inline `style` attribute, every `font-size` written in `px`, `rem` or `clamp(<px>, <vw>, <px>)` and never below 14 px (the committed `layout-rules.test.ts` throws on any other unit), no sentence of more than 20 words and no exclamation mark in any text a task adds.
- Dependencies are pinned to an exact version (no `^`, `~` or range), and the version must have been published at least 14 days before the day it is added. Check with `npm view <package> time` at install time.

## Tasks

- [ ] 1. Group 1 start: retire the superseded Landing tests
  - [x] 1.1 Delete the four retired Landing test files and nothing else
    - Delete `apps/viewer/test/screens/Landing.test.tsx`, `apps/viewer/test/screens/Landing.design.test.tsx`, `apps/viewer/test/app/screen-title.test.ts` and `apps/viewer/test/ui/creature-sizes.test.tsx` with the file delete tool. Change no other file, and rewrite no test in this commit.
    - The commit holds only these four deletions. Its subject is `test(viewer): retire Landing tests superseded by the Replay`. Its body names each file and the bestiary-viewer criteria it guarded:
      - `Landing.test.tsx`: bestiary-viewer 2.1, 2.3, 2.4, 2.9, 3.1, 3.2, 3.3, 3.4, 3.6, 10.3
      - `Landing.design.test.tsx`: bestiary-viewer 3.5, 13.6, 13.7, 13.8
      - `screen-title.test.ts`: bestiary-viewer 13.6
      - `creature-sizes.test.tsx`: bestiary-viewer 13.18, 13.23
    - The body also says that the behaviour still required is rewritten in new files by tasks 5.1, 5.2, 6.1, 6.7 and 6.8 of the `bestiary-story` spec.
    - _Requirements: 11.1, 11.3, 11.5_
    - _Validation: `npm run check` passes with this commit applied_

- [ ] 2. Closed-eye creature
  - [x] 2.1 Add the `closedEyeSurvivor` option to the Creature_Generator, with its example and property tests
    - Example tests first in `apps/viewer/test/bestiary/creature.closed-eye.test.ts`: `4.1 absent or false option is byte-identical to the five-argument call` for every species and state; `4.2 closed eyes keep the body stroke and fill, the eye count and the eye positions, use no lit-eye colour and no colour outside the tokens`; `4.5 the option is ignored for every state except survivor`; `4.6 the closed-eye survivor differs from the open-eyed survivor` for every species.
    - Property tests first in `apps/viewer/test/bestiary/creature.closed-eye.property.test.ts`, one property each and each with its header:
      - **Property 1: Closed-eye survivor keeps the topology.** For all species and seeds, the element-kind sequence outside the eyes and the body-curve count equal those of the open-eyed survivor. **Validates: Requirements 4.4**
      - **Property 2: Closed-eye output is deterministic.** For all species, seeds and mutants, two calls with `{ closedEyeSurvivor: true }` and identical arguments return byte-identical strings. **Validates: Requirements 4.3**
      - **Property 3: An absent option changes nothing.** For all species, seeds, states, mutants and sizes, no sixth argument, `{}` and `{ closedEyeSurvivor: false }` return the same string, and for any state other than survivor `{ closedEyeSurvivor: true }` returns that same string. **Validates: Requirements 4.1, 4.5**
      - **Property 4: Closed-eye and open-eyed survivors differ.** For all species and seeds the two strings differ, and the closed-eye string holds no lit-eye colour. **Validates: Requirements 4.2, 4.6**
    - In `apps/viewer/src/bestiary/creature.ts` add the optional sixth parameter `options?: { closedEyeSurvivor?: boolean }`. When `state` is `survivor` and the option is true, draw each `eye` element as a closed-lid stroke in the body ink stroke colour at the same position, in place of the lit circle. Touch no other element branch. In `apps/viewer/src/bestiary/Creature.tsx` add the optional `closedEyeSurvivor` prop passed straight through.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/bestiary/creature.closed-eye.test.ts test/bestiary/creature.closed-eye.property.test.ts` passes_

- [ ] 3. Pure core of the Replay (no `react` import)
  - [x] 3.1 Implement `screens/landing-select-star.ts` with its property test
    - Example tests first in `apps/viewer/test/screens/landing/select-star.test.ts`: `1.1 the Star is the one id surviving in before and killed in after`; `1.1 a Timeout in after counts as killed`; `1.1 a ghost is neither surviving nor killed`; `1.2 zero candidates is not ok`; `1.2 two candidates is not ok and none is picked`; `3.13 M equal to 0 is not ok`; `3.13 an empty baselineTests is not ok`; `3.13 a requirement number missing from the before requirements list is not ok`; `3.13 a location that names no line is not ok`; `3.2 the numbers N, M, K, A and B are counted from the two runs`.
    - Property test in `apps/viewer/test/screens/landing/select-star.property.test.ts`. **Property 8: A ghost is never the Star.** For any pair of generated Verdict objects, `selectStar` never returns a mutant that is a ghost in either file, and returns `ok: false` when zero or more than one mutant qualifies. **Validates: Requirements 1.1, 1.2**
    - Implement `selectStar(before, after)` returning `{ ok: true, star, numbers } | { ok: false }` as in the design. It is the single gate for criteria 1.1, 1.2, 2.10 and 3.13. Import types from `trick-or-test/report` only.
    - _Requirements: 1.1, 1.2, 2.10, 3.2, 3.13_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/select-star.test.ts test/screens/landing/select-star.property.test.ts` passes_

  - [x] 3.2 Implement the Step texts in `screens/landing-text.ts` with its property test
    - Example tests first in `apps/viewer/test/screens/landing/step-text.test.ts`: `2.1 the headline prints N as a plain integer on its second line`; `3.2 the heading and line of each Step`; `3.2 the Broken heading reads We planted one bug. when the story entry is absent`; `3.3 K equal to 0 reads all pass while it is in place`; `3.3 M equal to 1 reads 1 of 1 new test catches the bug`; `3.3 K equal to 1 and M greater than 1 reads catches`; `3.3 the default heading for K=3 and M=8`; `3.4 survived 1 test and survived N tests`; `3.4 killed by 1 new test and killed by K new tests`; `3.4 the Broken caption under the creature`.
    - Property test in `apps/viewer/test/screens/landing/step-text.property.test.ts`. **Property 7: Step text pluralises over every count.** For all non-negative N, M and K, the singular form is used if and only if the count is 1, the Caught heading follows the first matching rule of criterion 3.3, and every printed number is one of N, M, K, A, B. **Validates: Requirements 2.1, 3.2, 3.3, 3.4**
    - Create `apps/viewer/src/screens/landing-text.ts` with `headline`, `stepHeading`, `stepLine` and `underCreature` as in the design. `stepHeading(step, n, story)` always returns a `string`, never `undefined`: for Broken with a story entry it returns the entry's `brokenHeading`, for Broken without one the fixed text "We planted one bug.", and the other two Steps do not read the story. The Broken line (`stepLine`) is the same with or without the entry.
    - _Requirements: 2.1, 3.2, 3.3, 3.4_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/step-text.test.ts test/screens/landing/step-text.property.test.ts` passes_

  - [x] 3.3 Add the promise, plate, label and footer texts to `screens/landing-text.ts`
    - Tests first in `apps/viewer/test/screens/landing/text.test.ts`: `3.5 the promise label names the requirement number and title`; `3.16 the plate caption names the species and the criterion id and is the same on every Step`; `3.15 the tests label reads N tests and 1 test, and carries no story part by itself`; `3.9 the marks caption of each Step`; `3.9 one test file gives the whole file name in the New tests label`; `3.9 several files give M new tests and one labelled group each`; `3.9 the legend names the cross only on Caught`; `3.10 the footer holds the spec name and the first 7 characters of the commit`; `3.10 a commit shorter than 7 characters is printed whole`; `5.4 one claiming test gives its sentence with the ids in claims order`; `5.5 no claiming test gives no sentence`; `5.6 two claiming tests give one sentence each`.
    - Add `promiseLabel`, `plateCaption`, `testsLabel`, `marksCaption`, `newTestsLabel`, `legend`, `footer` and `whyNobodyNoticed` to `landing-text.ts`.
    - _Requirements: 3.5, 3.9, 3.10, 3.15, 3.16, 5.4, 5.5, 5.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/text.test.ts` passes_

  - [x] 3.4 Implement `screens/landing-diff.ts` with its property test
    - Example tests first in `apps/viewer/test/screens/landing/diff.test.ts`: `3.5 the Star line strikes through the removed characters` using the original `Math.max(0, Math.min(raw, subtotal))` and replacement `Math.min(raw, subtotal)`; `3.6 an insertion is marked added and not removed`; `3.5 equal original and replacement give only kept parts`.
    - Property test in `apps/viewer/test/screens/landing/diff.property.test.ts`. **Property 6: The promise-line diff round-trips.** For all strings `original` and `replacement` placed in a line, the parts that are not `added` join to the original line and the parts that are not `removed` join to the replaced line. **Validates: Requirements 3.5, 3.6**
    - Implement `diffReplacement(line, original, replacement)` as the prefix and suffix trim in the design, returning `DiffPart[]`.
    - _Requirements: 3.5, 3.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/diff.test.ts test/screens/landing/diff.property.test.ts` passes_

  - [x] 3.5 Implement `screens/landing-marks.ts` with its property tests
    - Example tests first in `apps/viewer/test/screens/landing/marks.test.ts`: `3.7 groups follow first appearance and the file label drops the directory and the .test.ts suffix`; `3.8 a mark is ringed when its test claims the Star criterion`; `3.8 kind property gives a diamond and kind example a square`; `3.9 New tests are the after tests whose id is absent from before`; `3.9 only a New test among killingTests is crossed`.
    - Property tests, each in its own file with its header:
      - `apps/viewer/test/screens/landing/marks.property.test.ts`. **Property 5: Baseline grouping is a partition.** For any list of baseline tests, `groupBaselineTests` returns groups whose marks number exactly the input length, hold each test once, keep the input order inside a group and order groups by first appearance of their file. **Validates: Requirements 3.7**
      - `apps/viewer/test/screens/landing/marks.phrase.property.test.ts`. **Property 13: The count phrase follows the files of the New tests.** For any Baseline tests of `before` and `after`, with M New tests in F files, `newTestsPhrase` ends with "in a new file." if and only if M is at least 1, F is 1 and no Baseline test of `before` belongs to that file; the number it prints is M; and "test" is singular if and only if M is 1. **Validates: Requirements 6.1**
    - Implement `groupBaselineTests`, `newTestGroups` and `newTestsPhrase(beforeTests, afterTests)` as in the design. `newTestsPhrase` is pure and returns the whole count phrase with its full stop: "M new tests in a new file." (singular "1 new test in a new file.") when every New test is in a new file and F is 1, otherwise "M new tests." (singular "1 new test.").
    - _Requirements: 3.7, 3.8, 3.9, 6.1_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/marks.test.ts test/screens/landing/marks.property.test.ts test/screens/landing/marks.phrase.property.test.ts` passes_

  - [x] 3.6 Implement `screens/landing-witness.ts` and `screens/landing-claims.ts` with the witness property test
    - Example tests first in `apps/viewer/test/screens/landing/witness.test.ts`: `5.1 the call prints the export name and args indented 2 spaces, and the export name with empty parentheses for empty args`; `5.2 witness rows follow the key order of the expected value`; `5.2 a differing key gets the not-equal mark and an equal key gets none`; `5.3 a non-object side gives two text lines unchanged`; `5.9 an expected object with no keys gives no rows`; `5.10 a key missing from the mutated outcome gives an empty cell and the mark`; `5.10 a key only in the mutated outcome gets no row`. In `claims.test.ts`: `5.4 one claiming test gives its ids in claims order`; `5.5 no claiming test gives no entry`; `5.6 two claiming tests give one entry each in baseline order`.
    - Property test in `apps/viewer/test/screens/landing/witness.property.test.ts`. **Property 9: Witness rows follow the expected value.** For any two JSON objects as expected and mutated values, `witnessView` returns one row per key of the expected value in its key order, no row for a key found only in the mutated value, and `differs` on a row if and only if the two values are not deeply equal. **Validates: Requirements 5.2, 5.10**
    - Implement `witnessView`, `witnessCall` and `claimingTests` as in the design.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.9, 5.10_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/witness.test.ts test/screens/landing/claims.test.ts test/screens/landing/witness.property.test.ts` passes_

  - [x] 3.7 Implement `screens/landing-coverage.ts` and the coverage texts, with the strykerCounts property test
    - Example tests first in `apps/viewer/test/screens/landing/coverage.test.ts`: `6.2 equal strykerCounts give the Same score heading and the did-not-move line`; `6.2 different counts give the score-moved heading, stop the line after Promises guarded, and never start with Same score`; `6.1 G equal to 1 ends the heading with One more promise guarded`; `6.1 G greater than 1 and G of 0 or less end the heading as specified`; `6.1 every New test in a new file with F equal to 1 begins the line with M new tests in a new file., and 1 new test in a new file. when M is 1`; `6.1 New tests in several files begin the line with M new tests., and 1 new test. when M is 1`; `6.1 a New test in a file that already holds a Baseline test of before begins the line with M new tests.`; `6.5 equal counts give fact 1 as D of T, before and after, with its fixed line`; `6.5 different counts give D1 of T1 before and D2 of T2 after and no line`; `6.5 the D of T sentence appears at most once`; `6.11 line fact for X equal to 1, 2 and 3 or more`; `6.11 the caught sentence for each Y and X case, and none for Y equal to 0`; `6.11 X equal to 0 gives no fact`; `6.11 the replacement values are shown as the report holds them`; `6.12 the heading uses held plus notHeld and never claimCounts.total`; `6.12 C equal to 1 reads 1 claim checked`; `6.12 a sentence whose number is 0 is not drawn and absent claimCounts gives no fact`; `6.3 seal rows group by requirement number in ascending order and keep coverage-list order inside a group`; `6.8 the caption names P as the Promise count`.
    - Property test in `apps/viewer/test/screens/landing/coverage.property.test.ts`. **Property 12: The score branch is exclusive.** For any two `strykerCounts`, the heading starts with "Same score. " and fact 1 reads "D of T, before and after." if and only if `detected`, `undetected` and `total` are all equal; otherwise the heading starts with "The score moved. ". **Validates: Requirements 6.2, 6.5**
    - The three `6.1` count-phrase tests build their Baseline tests as fixtures, take the phrase from `newTestsPhrase` (task 3.5), pass it to `coverageLine` and check the start of the returned line. `coverageLine` receives the phrase and does not rebuild it.
    - Implement `scoreView`, `lineFact`, `claimFact` and `sealRows`, and add `coverageHeading`, `coverageLine` and the caption text to `landing-text.ts`.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.8, 6.11, 6.12_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/coverage.test.ts test/screens/landing/coverage.property.test.ts` passes_

  - [x] 3.8 Implement `screens/landing-story.ts` (holes and links) with its property tests
    - Example tests first in `apps/viewer/test/screens/landing/story-helpers.test.ts`: `7.4 each hole root input, spec, bug, promises and line is filled from its source`; `7.4 a hole with no value omits the sentence`; `7.4 a value that is not a finite number or a string omits the sentence`; `7.5 a blob link is built from address, branch, path and optional line`; `7.5 a commit link is built from the address and a 40-character id`; `7.5 a relative address is rejected`; `7.5 an empty path, a leading slash and a dot-dot segment are rejected`; `7.5 a line outside 1 to 1000000 is rejected`; `7.5 a commit id that is not 40 hexadecimal characters is rejected`.
    - Property tests in `apps/viewer/test/screens/landing/story-helpers.property.test.ts`:
      - **Property 10: Holes leave no marker.** For any template and values, `fillHoles` returns `undefined` or a string with no `{{`, and returns `undefined` whenever a hole has no value. **Validates: Requirements 7.4**
      - **Property 11: Only safe links are built.** For any address, branch, path, line and commit id, `buildRepoLink` returns `undefined` if the address is not absolute, the path is empty, absolute or has a `..` segment, the line is out of range, or the commit id is not 40 hexadecimal characters, and otherwise returns the fixed `blob` or `commit` shape. **Validates: Requirements 7.5**
    - Implement `fillHoles(template, values)` and `buildRepoLink(ref, link)` as in the design. The source holds no literal `http://` or `https://`.
    - _Requirements: 7.4, 7.5, 10.8_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/story-helpers.test.ts test/screens/landing/story-helpers.property.test.ts` passes_

  - [x] 3.9 Strike exactly the characters the bug removes
    - Example tests first in the new file `apps/viewer/test/screens/landing/promise-line.test.ts`: `3.5 the committed Star gives five parts: kept "  return", removed " Math.max(0,", kept " Math.min(raw, subtotal)", removed ")", kept ";", and no part is added`, using the original `Math.max(0, Math.min(raw, subtotal))` and the replacement `Math.min(raw, subtotal)` placed in the line `  return Math.max(0, Math.min(raw, subtotal));`; `3.6 an insertion gives kept "f(a", added ", b", kept ");"` for the line `f(a);` and the replacement `f(a, b)`, with no part removed; `3.5 equal original and replacement give one kept part and no removed or added part`; `3.5 texts with no shared run give the original as removed and the replacement as added, with the line around them kept`.
    - Property test first in the new file `apps/viewer/test/screens/landing/promise-line.property.test.ts`, with the header `// Feature: bestiary-story, Property 14: The promise line keeps the shared run and adds or removes nothing that the other string already holds`. **Property 14: The promise line keeps the shared run and adds or removes nothing that the other string already holds.** For all strings `original` and `replacement` placed in a line, the parts returned by `promiseLineParts` satisfy the round trip of Property 6, and two further claims hold: (a) for any `original` that holds `replacement` as one piece (as a substring), no part is `added`; (b) for any `replacement` that holds `original` as one piece (as a substring), no part is `removed`. **Validates: Requirements 3.5, 3.6**
    - Implement `promiseLineParts(line: string, original: string, replacement: string): DiffPart[]` in `apps/viewer/src/screens/landing-diff.ts`, as the design describes it: find the longest shared run, mark it `kept`, and call `diffReplacement` for the text on the left of the run and for the text on the right of it, once on each side. Leave `diffReplacement` and its committed tests (`diff.test.ts`, `diff.property.test.ts`) exactly as they are.
    - The task changes `apps/viewer/src/screens/landing-diff.ts` and adds the two test files above, and nothing else.
    - _Requirements: 3.5, 3.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/promise-line.test.ts test/screens/landing/promise-line.property.test.ts` passes, and `npm test -w trick-or-test-viewer -- test/screens/landing/diff.test.ts test/screens/landing/diff.property.test.ts` still passes unedited_

- [ ] 4. The Story_File and its loader
  - [x] 4.1 Create `apps/viewer/data/story.json` and `src/loader/story.ts`
    - Tests first in `apps/viewer/test/loader/story.test.ts`, reading the committed file with `node:fs`: `7.8 every limit of 7.4 holds for sentences, link texts, line numbers and the number of Built inside Kiro entries`; `7.8 no story sentence holds a digit outside a hole`; `7.8 every hole root is one the Landing fills`; `7.8 the first link of Why nobody noticed carries a line and its line text, and the emphasis occurs in that line text`; `7.1 the committed file has an entry for the Star id read from the committed before and after runs, with every field of 7.1`; `7.1 the Broken heading is We removed one guard. with no line`; `7.5 every Link_Entry builds a link`; `10.6 no sentence of the file has more than 20 words or an exclamation mark`; `7.2 the file lives outside public/demo and outside src`.
    - Create `apps/viewer/data/story.json` with the file editing tools. Copy the sentences from `.trickortest/mockups/` (`Main.dc.html`, `Landing-375.dc.html`), turn every number of a sentence into a named hole (the three numbers of the opening line, the `-100` of the second paragraph, the promise count of a description, the line hole of a link text), and use these targets (criterion 7.9): Repository_Address `https://github.com/aalvaropc/trick-or-test`, Repository_Branch `main`; commit `51dfc4dbdaa604a607a1530bcfb582e00bd6eccf` for "see the commit" and "the commit Kiro made"; `examples/pricing/test/helpers/arbitraries.ts` line 37 with line text `amountCents: fc.integer({ min: 0, max: 10_000_000 }),`; `examples/pricing/test/validation.test.ts` line 194 with line text `{ kind: 'fixed', amountCents: -100, minSubtotalCents: 0 },`; and, with no line, `.kiro/specs/cart-pricing/requirements.md`, `.kiro/specs/mutant-engine/requirements.md`, `.kiro/specs/bestiary-viewer/tasks.md`, `.kiro/steering/no-fake-tests.md` and `.kiro/hooks/quality-gate.json`.
    - Create `apps/viewer/src/loader/story.ts` with the types of the design (`LineLink`, `PathLink`, `CommitLink`, `LinkEntry`, `StoryEntry`, `Story`) and `export const committedStory: Story = storyJson` from `import storyJson from "../../data/story.json"`. Add no schema library and make no `fetch`. If `tsc -b` needs it, add `data/story.json` to the `include` of `apps/viewer/tsconfig.json` and enable `resolveJsonModule` there, and change no other tsconfig.
    - Do not edit `npm run demo` or its generator.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.8, 7.9, 10.1, 10.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/loader/story.test.ts` passes, and `npm run typecheck` passes_

  - [x] 4.2 Test the link targets of the Story_File against the working tree
    - Test first in `apps/viewer/test/loader/story-links.test.ts`, reading the working tree and not a commit: `7.9 every path of a Link_Entry exists`; `7.9 every file holds at least the line its Link_Entry names`; `7.9 every line text equals that line with the spaces at both ends removed`; `7.9 the committed targets are those of criterion 7.9, including line 194 for validation.test.ts and the commit 51dfc4dbdaa604a607a1530bcfb582e00bd6eccf`; `7.9 the Repository_Address and the Repository_Branch are the committed values`.
    - Change no source. IF a target path or line does not hold the text named in 4.1, THEN stop, name the target and report to the owner. Do not edit a fixture file in `examples/pricing` or any file outside the three allowed places.
    - _Requirements: 7.9_
    - _Validation: `npm test -w trick-or-test-viewer -- test/loader/story-links.test.ts` passes_

- [ ] 5. Tests rewritten for the screens this spec does not change
  - [x] 5.1 Rewrite the screen title tests, one file per screen
    - Create `apps/viewer/test/screens/Verdict.title.test.ts`, `Specimen.title.test.ts`, `Hunt.title.test.ts` and `PlainView.title.test.ts`, each covering the cases of the retired `screen-title.test.ts` for that screen, with names starting `bestiary-viewer 13.6`, and only that screen. The Landing title cases are not rewritten: the Landing title is criterion 2.1.
    - The tests call `screenTitle` unchanged and pass against the current source without any source edit.
    - _Requirements: 11.3_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/Verdict.title.test.ts test/screens/Specimen.title.test.ts test/screens/Hunt.title.test.ts test/screens/PlainView.title.test.ts` passes_

  - [x] 5.2 Rewrite the creature size table tests
    - Create `apps/viewer/test/ui/creature-sizes-table.test.ts` covering the `bestiary-viewer 13.18` table check, the `bestiary-viewer 13.23` verdict-draws-a-creature-in-every-place check and the `bestiary-viewer 13.23` size equality check for the verdict, hunt, specimen and plain view screens. Leave the Landing case out: task 6.1 adds it.
    - _Requirements: 11.3_
    - _Validation: `npm test -w trick-or-test-viewer -- test/ui/creature-sizes-table.test.ts` passes_

- [ ] 6. The Replay and the new Landing_Screen
  - [x] 6.1 Implement `screens/landing/CreaturePlate.tsx`
    - Tests first in `apps/viewer/test/screens/landing/CreaturePlate.test.tsx`: `3.1 one svg at the specimenPlate size on every Step`; `3.1 Broken draws a survivor with closed eyes, Unnoticed a survivor with lit eyes, Caught a killed creature`; `3.1 width and height are equal on all three Steps and equal the specimenPlate size`; `3.16 the caption under the plate is the same on all three Steps`; `2.8 switching Step remounts the creature and starts no animation`.
    - Render one `Creature` at `specimenPlate` with `key={step}` and the plate caption, as in the design. Add the plate's CSS class and rule.
    - _Requirements: 2.8, 3.1, 3.16, 10.7_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/CreaturePlate.test.tsx` passes_

  - [x] 6.2 Implement `Replay.tsx`, `PromiseBlock.tsx` and `MarksPanel.tsx`
    - Tests first in `apps/viewer/test/screens/landing/Replay.test.tsx` and `Replay.design.test.tsx`: `2.2 three Steps and Unnoticed shown first`; `2.3 three toggles with aria-pressed and the exact labels, and one main button with the label of each Step`; `2.4 the main button moves Broken to Unnoticed to Caught to Broken`; `2.5 a toggle shows its own Step and the active toggle changes nothing`; `2.6 the live region announces the heading once per change and nothing on first render or on a repeat`; `2.7 no key handler is attached to document or window`; `2.11 tab order is the three toggles, then the main button, and focus stays on the activated button`; `2.9 reduced motion shows the same Replay`; `3.2 and 3.4 the text of each Step`; `3.5 the promise block and the struck-through source line`; `3.6 an inserted character is added and not struck`; `3.14 the In plain words and Removed sentences come from the story entry and are omitted alone without it`; `3.15 the N tests label with and without the story part`; `3.7, 3.8 and 3.9 the marks, rings, crosses, legend and accessible names`; `3.10 the footer line and the two links`.
    - `PromiseBlock` draws the promise line from `promiseLineParts` (task 3.9) and never calls `diffReplacement` directly. The test `3.5 the promise block and the struck-through source line` expects the five parts of the committed Star: kept `  return`, removed ` Math.max(0,`, kept ` Math.min(raw, subtotal)`, removed `)`, kept `;`, with nothing added.
    - Implement the three components with the pure functions of task 3. The Replay takes the story entry as an optional prop. Add the `.replay__*` CSS and a rule in `styles/motion.css` that sets `transition: none` and `animation: none` for `.replay *`. Add no inline `style` attribute and no new colour.
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.11, 3.2, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.14, 3.15, 10.5, 10.7_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/Replay.test.tsx test/screens/landing/Replay.design.test.tsx` passes_

  - [x] 6.3 Implement `WitnessBlock.tsx`
    - Tests first in `apps/viewer/test/screens/landing/WitnessBlock.test.tsx`: `5.1 the block title, the opening line with its three proof holes filled, the call, the table columns and the confirmation note`; `5.2 the table rows and the not-equal mark`; `5.3 a non-object side gives two labelled lines`; `5.4 the claim sentence names the ids of the claiming test`; `5.5 no claim gives no sentence and no placeholder`; `5.7 the paragraphs, the quoted line with the emphasis in bold ember, and the three links appear when the entry exists`; `5.7 a rejected link or an unfilled hole omits that item alone`; `5.8 no witness omits One input, two answers and keeps Why nobody noticed with the proof-hole sentences omitted`; `5.9 an empty expected object shows the headings and no rows`; `7.6 no story entry omits the story sentences and links only`.
    - Implement the block using `witnessView`, `witnessCall`, `whyNobodyNoticed`, `fillHoles` and `buildRepoLink`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 7.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/WitnessBlock.test.tsx` passes_

  - [x] 6.4 Implement `CoverageBlock.tsx` with the three facts
    - Tests first in `apps/viewer/test/screens/landing/CoverageBlock.test.tsx`: `6.1 heading and line`; `6.2 equal strykerCounts show the Same score heading and the did-not-move line, different counts show the score-moved heading`; `6.3 Before and After seal rows grouped by requirement number, one seal per criterion, each in the kind of its Coverage_Status`; `6.4 the facts appear in the order fact 1, fact 2, fact 3 and a fact without a source is omitted whole`; `6.5 fact 1 in the equal and in the different case, and D of T appears once on the page`; `6.8 the caption names the Promise count`; `6.11 fact 2 heading and line for X of 1, 2 and 3`; `6.11 the Neither removes the guard sentence comes from the story entry and is omitted without it`; `6.12 fact 3 heading and sentences, with a zero-number sentence not drawn`.
    - Implement the component. Keep each requirement group of seals together with CSS only (`break-inside: avoid`, `flex-wrap`). Draw seals with the existing `SealDrawing`.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.8, 6.11, 6.12, 7.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/CoverageBlock.test.tsx` passes_

  - [x] 6.5 Implement `BuiltInKiro.tsx`
    - Tests first in `apps/viewer/test/screens/landing/BuiltInKiro.test.tsx`: `6.6 the block title, the opening text, and one link with one description line per usable entry`; `6.6 a description with the promise hole is filled with the Promise count`; `6.6 a rejected link omits that entry alone`; `6.6 no story entry, or no usable entry, omits the block with its title`; `7.5 the link of a path with no line has no line fragment`.
    - Implement the component with `fillHoles` and `buildRepoLink`.
    - _Requirements: 6.6, 7.4, 7.5, 7.6_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/BuiltInKiro.test.tsx` passes_

  - [x] 6.6 Implement the "Load your own run." block
    - Tests first in new files `apps/viewer/test/screens/landing/drop-zone.test.tsx` and `privacy-statement.test.tsx`: `6.9 the block holds the heading, the fixed sentence, the drop zone and the file-name line, in that order`; `6.9 the region keeps the accessible name Load a run and the three drop zone texts are unchanged`; `6.9 the three file names are in Inline_Code`; `10.4 the picker is a button.button named Choose files with a hidden native input and is the only tab stop of the zone, located by role and not by counting stops from the top`; `10.4 dragging sets and clears data-dragging`; `6.9 the statement that files never leave the browser is visible`.
    - Add `LoadYourOwnRun.tsx` that wraps the existing `DropZone` and its texts unchanged. Change no behaviour of `DropZone`.
    - _Requirements: 6.9, 10.4_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/drop-zone.test.tsx test/screens/landing/privacy-statement.test.tsx` passes_

  - [x] 6.7 Rewrite `Landing.tsx` and add `FallbackHeadline.tsx`
    - Tests first in new files `apps/viewer/test/screens/landing/error-views.test.tsx` and `demo-links.test.tsx`: `2.10 a failed fetch, invalid content, a run slower than 5 seconds, no Star, two Stars, M equal to 0, an empty baselineTests, a missing requirement and a location with no line each show the fallback headline and no Replay`; `2.10 the no-data state shows the line Open the full report: with the two demo links, the error view, the eyebrow, the lede, Load your own run. and the font licences`; `2.10 the error view names the file and both demo links stay active, with no disabled state`; `2.12 the eyebrow above the headline and the lede below it`; `2.1 the h1 has the two lines and one colour`; `1.4 one page header`; `1.5 the navigation holds exactly Plain view while no Run is loaded`; `10.3 the navigation links are direct children of nav[aria-label="Screens"]`; `10.2 the page keeps .page[data-screen], one h1.page__title and .page__header in the same DOM order`; `3.12 exactly one link named before the hunt and one named after the hunt in every state, and no other link ending in the hunt`; `6.7 the line Every number on this page comes from two recorded runs of the spec name appears only when the Replay is drawn`; `8.4 the font licences block keeps its current sentence and two licence texts in group 1`.
    - Rewrite `apps/viewer/src/screens/Landing.tsx` with the props `story?: Story` (default `committedStory`), `loadError?` and `notice?`. Load `before` and `after` with `fetchDemoRun` under the 5-second limit, apply `selectStar`, and render the Replay and the blocks or the fallback. Take the story entry for the Star id and draw every story sentence and link only when it exists (criterion 7.6). Add no bare digit literal to the file other than the existing wait constant, because the sealed `cross-cutting.test.tsx` scans it. Remove the `landing` branch of `screen-title.ts` only if nothing else calls it.
    - _Requirements: 1.3, 1.4, 1.5, 2.1, 2.10, 2.12, 3.12, 3.13, 6.7, 7.3, 7.6, 7.7, 10.2, 10.3, 10.4_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/error-views.test.tsx test/screens/landing/demo-links.test.tsx` passes_

  - [x] 6.8 Test the block order, the Landing creature size and the story prop
    - Tests in new files: `apps/viewer/test/screens/landing/block-order.test.tsx` (`6.10 the blocks follow the order page header, eyebrow, headline and lede, Replay, One input two answers, coverage block, Built inside Kiro, Load your own run, the every-number line, font licences`; `3.11 the DOM order is controls, plate with caption, heading and line, promise, marks`), `apps/viewer/test/ui/creature-sizes-landing.test.tsx` (`3.1 the Landing svg has width and height equal to the specimenPlate size`) and `apps/viewer/test/screens/landing/story-prop.test.tsx`: `7.6 with the committed story, every story sentence and story link is drawn`; `7.6 with no story, no story sentence and no story link is drawn and the rest of the page is unchanged`; `7.6 with a story keyed by another id, the entry of that id is not drawn and the rest of the page is unchanged`; `7.7 no placeholder text is present in any of the three cases`.
    - No source change is expected. If a test needs one, report it before changing source.
    - _Requirements: 3.1, 3.11, 6.10, 7.6, 7.7_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing/block-order.test.tsx test/ui/creature-sizes-landing.test.tsx test/screens/landing/story-prop.test.tsx` passes_

- [ ] 7. Browser_Suite additions (Playwright, never part of `npm run check`)
  - [x] 7.1 Added test 1: the first screen fits at 1280x800 and 375x812
    - Create `apps/viewer/e2e/landing-fit.e2e.ts`, reusing `helpers/routes.ts` viewports. Name: `3.11 Landing fits with no horizontal overflow at 1280x800 and 375x812`. At 375 px also assert the block order of 3.11 from the DOM positions of the controls, plate, heading, promise and marks.
    - _Requirements: 3.11, 10.9_
    - _Validation: `npm run test:browser -w trick-or-test-viewer -- landing-fit` passes_

  - [x] 7.2 Added test 2: every number is explained by the runs and the story
    - Create `apps/viewer/e2e/landing-numbers.e2e.ts` in the manner of `prime-fixture.e2e.ts`. Build the allow-list from the two committed Demo_Runs, the computed values of 2.1, 3.2, 3.4, 6.1, 6.11 and 6.12, and the committed Story_File links (line numbers, commit prefix), scan the visible text of the Landing for any digit run the list does not explain, and self-check by injecting a decoy number that the test expects to be flagged. Name: `1.3 the Landing shows only numbers the Demo_Runs and the Story_File explain`.
    - _Requirements: 1.3, 7.4, 7.7_
    - _Validation: `npm run test:browser -w trick-or-test-viewer -- landing-numbers` passes_

  - [x] 7.3 Added test 3: the three steps
    - Create `apps/viewer/e2e/landing-steps.e2e.ts`. Click each toggle and the main button through its three labels. Assert `aria-pressed`, the labels, that the live region changes once per Step change and not on a repeat click, that focus stays on the activated button, and that computed transition duration is 0s and animation is none, also under reduced motion. Name: `2.2 the three Steps are reachable by toggle and by the main button`.
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.8, 2.9, 2.11_
    - _Validation: `npm run test:browser -w trick-or-test-viewer -- landing-steps` passes_

  - [x] 7.4 Added test 4: no horizontal overflow in every Step at 375, 768 and 1280
    - Create `apps/viewer/e2e/landing-overflow.e2e.ts` with its own width list of 375, 768 and 1280. For each width and each Step, click to the Step and assert `scrollWidth` is not greater than the viewport width. Name: `10.9 the Replay has no horizontal overflow at 375, 768 and 1280 in every Step`.
    - _Requirements: 10.9_
    - _Validation: `npm run test:browser -w trick-or-test-viewer -- landing-overflow` passes_

  - [x] 7.5 Composition (a): the header and the page padding
    - Rules shared by tasks 7.5 to 7.12, which this task and each of the others follow:
      - Sentence rule (Requirement 12): a sentence that the requirements give in full is one text in one element, and its colour, weight, size and font apply to that element as a whole. No task adds a span, a helper or a class that styles a part of such a sentence. The only parts with a style of their own are the ones the Sentence rule lists: "Nobody noticed." in the Unnoticed heading, the Criterion id (alone in its element), the removed and added parts of a source line, the emphasised substring of a quoted line of code, Inline_Code and the cells of the table.
      - Write the browser test first, in the new file this task names under `apps/viewer/e2e/`, and run it to see it fail for the right reason. Then change the style sheets and components. Never edit a test file of an earlier task and never edit a committed test. A sealed test that fails stops the task: name it and report to the owner, as in the conventions.
      - The task runs BOTH validation commands itself, `npm run check` and `npm run test:browser -w trick-or-test-viewer`, because the owner's gate runs only the first.
      - Composition is made with style sheets, wrappers, class names and attributes only, keeps the DOM order of criterion 3.11, leaves `CREATURE_SIZES` unchanged, adds no animation or transition, no colour outside `tokens.css` and no inline `style` attribute (criterion 12.36). Every size, gap and breakpoint is the number of Requirement 12. A measure may be read from `.trickortest/mockups/Main.dc.html` (wide) and `.trickortest/mockups/Landing-375.dc.html` (narrow); no spec text, test name or source file refers to them.
      - Breakpoints are the three of the design: `(min-width: 1024px)`, `(min-width: 768px)` and `(max-width: 767px)`. No `@container` query.
      - Run the browser tests only through the npm script, from the repository root: `npm run test:browser -w trick-or-test-viewer`. To run one file while you work, add its name after `--`: `npm run test:browser -w trick-or-test-viewer -- landing-header`. Never call `npx playwright` directly: the owner's supervisor approves the npm script by itself, and it stops the run on `npx playwright` until a person reads the command. Before the commit, run the whole suite once.
    - Test first in the new file `apps/viewer/e2e/landing-header.e2e.ts`, with the viewports of `helpers/routes.ts` or its own widths: `12.1 the header row shows the mark and the nav on one row at the stated heights`; `12.2 the eyebrow, h1 and lede stack under the header row in order with the stated gaps`; `12.32 side padding and content width: 48px wide, 16px narrow, content at most 1280px`. The test also reads the computed font sizes, colours and the DOM order of the five header children.
    - Edit `apps/viewer/src/styles/layout.css` or `apps/viewer/src/styles/screens.css`, whichever holds the rule being extended, adding rules scoped under `.page[data-screen="landing"] .page__header` (grid areas `mark nav`, `title title`, `eyebrow eyebrow`, `lede lede`; `grid-area` on `.page__mark`, `.page__title`, `.page__nav`, `.landing__eyebrow`, `.landing__intro`) and the Landing side padding and `max-width`. Leave the unscoped `.page__header` flex rule as it is, so the other screens keep their header. The `.landing__intro` rule changes its `max-width` only inside the Landing scope. Add no wrapper and change no component: the five classes already exist. If a component edit turns out to be needed, stop and report before making it.
    - Scope check for 12.35: run the sealed non-Landing design tests (`ScreenFrame.design.test.tsx`, `Verdict.design.test.tsx`, `Hunt.design.test.tsx`, `Specimen.design.test.tsx`, `PlainView.design.test.tsx`) unedited and see them pass. This is the way 12.35 is verified; it has no browser test of its own.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-header.e2e.ts` and the one or two style sheets this task changed (`apps/viewer/src/styles/layout.css`, `apps/viewer/src/styles/screens.css`), subject `feat(viewer): compose the Landing header and page padding`.
    - _Requirements: 12.1, 12.2, 12.32 (side padding and content width), 12.35, 12.36_
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.6 Composition (b): the Replay panel, bands, two columns, plate and first screen
    - Follow the shared rules written under task 7.5.
    - Test first in the new file `apps/viewer/e2e/landing-replay-layout.e2e.ts`: `12.3 the Replay panel has three bands separated by rules`; `12.4 the controls band shows toggles left and the main button right from 768px`; `12.5 the main button look per Step and no ember control`; `12.6 narrow: toggles share one row, the main button is full width below them`; `12.7 wide: two columns, right column 400px with a left rule`; `12.9 narrower than 1024px: one column in the 3.11 order`; `12.10 the plate is a double frame sized 320px wide and at most 200px narrow`; `12.11 the status row shows a 28px seal and two lines with a 48px reserved zone`; `12.12 the plate frame has the same box on the three Steps`; `12.13 at 1280x800 and 375x812 the controls, heading and line, and plate are above the fold`; `12.14 the Replay is at most 760px tall at 1280px on each Step`; `12.21 the footer band is one row from 768px and stacks narrower`; `12.34 no route is wider than its viewport at 375, 768 and 1280 after this task's edits`.
    - Edit `apps/viewer/src/styles/screens.css` (the `.replay*` rules, with `order`, the panel, the bands, the toggles, the main button, the plate frames, the status row, the footer) and, where a rule needs it, `apps/viewer/src/styles/layout.css`. Do not touch `tokens.css`.
    - Edit the components in `apps/viewer/src/screens/landing/`: `Replay.tsx` puts `data-step={step}` on the `.replay` root element (task 7.7 styles the line of Caught through it), adds the wrapper `<div className="replay__left">` around `.replay__text`, `.replay__promise` and `.replay__marks-panel`, and gives the main button `button button--secondary replay__main` on the Caught Step and `button button--primary replay__main` on the others (criterion 12.5, no ember control); `CreaturePlate.tsx` adds the wrapper `<div className="replay__plate-inner">` around the `Creature` only and a `<span className="replay__under-seal">` around the `SealDrawing` of the status. Every new class gets a rule in the style sheets (criterion 10.7). Add no key to `CREATURE_SIZES`: CSS scales the existing svg.
    - Check before editing that no committed test reads the parent of a moved node. The committed `block-order.test.tsx`, `Replay.test.tsx`, `Replay.design.test.tsx` and `CreaturePlate.test.tsx` use descendant lookups, so they must pass unedited. If one fails, stop and report.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-replay-layout.e2e.ts`, `apps/viewer/src/styles/screens.css`, `apps/viewer/src/styles/layout.css` (only if changed), `apps/viewer/src/screens/landing/Replay.tsx` and `apps/viewer/src/screens/landing/CreaturePlate.tsx`, subject `feat(viewer): compose the Replay panel, columns and plate`.
    - _Requirements: 12.3, 12.4, 12.5, 12.6, 12.7, 12.9, 12.10, 12.11, 12.12, 12.13, 12.14, 12.21, 12.34, 12.36_
    - This task creates the `.replay__left` wrapper that criterion 12.8 needs. Task 7.7 writes the test of 12.8 and places the promise and the marks side by side.
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.7 Composition (c): the Step heading, the promise and the marks
    - Follow the shared rules written under task 7.5.
    - Tests first. Browser test in the new file `apps/viewer/e2e/landing-promise-marks.e2e.ts`: `12.8 the promise and the marks panel are side by side at 1265px (721px available) and at 1280px (736px available), with a 28px gap, and stacked with a 24px gap, measured from the bottom of the promise to the top of the marks panel, below the width where the 708px row no longer fits`; `12.15 the heading colours Nobody noticed. only, and the Caught line is one verdigris bold text under data-step caught`; `12.16 the id is alone in its element, the Criterion_Text has the font, size and colour of its paragraph, the source box holds the label and the wrapping line, and Removed: is one text in one element`; `12.17 marks are 12px in a 16px cell and groups flow with the stated gaps`; `12.18 marks are coloured per Step and New tests per killingTests`; `12.19 a single New-test file shows the file name once, in one element, with no group label`; `12.20 the new-tests label and the legend are one 14px text each with no child element, and the caption zone reserves the tallest Step's height`. Component test in the new file `apps/viewer/test/screens/landing/marks-single-file.test.tsx`, rendering `MarksPanel` on Caught and reading the sentence with `textContent`, never `getByText`: `12.19 one file of New tests: the file name is in the new-tests label and the group has no label`; `12.19 several files of New tests: each group has its label`; `12.19 the baseline groups keep their labels in both cases`. Unit tests in the new file `apps/viewer/test/screens/landing/heading-parts.test.ts`: `12.15 stepHeadingParts joins to the string of stepHeading on every Step`; `12.15 only the Unnoticed heading has an emphasis part, and it is Nobody noticed.`.
    - No logic change in `apps/viewer/src/screens/landing-marks.ts`: `newTestGroups`, `newTestsLabel` and `MarkGroup` stay exactly as they are, because the committed `marks.test.ts`, `text.test.ts` and `Replay.test.tsx` read the group label. The single-file case is a drawing rule of `MarksPanel` (below). The committed tests must pass unedited; if one fails, stop and report instead of editing it.
    - Only the Unnoticed heading has a styled part. Add the pure function `stepHeadingParts(step, n, story)` to `apps/viewer/src/screens/landing-text.ts`, returning `{ plain, emphasis? }` where only Unnoticed sets `emphasis` ("Nobody noticed."), and the parts join to the string of `stepHeading`. Leave `stepHeading` and `stepLine` as they are, so that the committed `step-text.test.ts` and `step-text.property.test.ts` pass unedited. If that cannot be done without editing a committed test, stop and report.
    - The line of Caught, "Removed:", the new-tests label and the legend get no span and no helper: each is one text in one element. The line of Caught is styled by the `data-step` attribute that task 7.6 put on `.replay`, with the rule `.replay[data-step="caught"] .replay__line` (verdigris, bold). "Removed: …" is one `<p>` with no span on its first word.
    - Edit the components `apps/viewer/src/screens/landing/Replay.tsx`, `PromiseBlock.tsx` and `MarksPanel.tsx`:
      - `Replay.tsx`: the heading renders `plain` and then `<span className="replay__heading-emphasis">` for `emphasis`. The line of Caught gets no span.
      - `PromiseBlock.tsx`: `<p className="replay__criterion-text"><span className="replay__criterion-id">{id}</span>{" "}<CriterionText text={...} /></p>`. The id is alone in its span. `CriterionText` is shared and wraps each plain part in an unstyled inner span, so the Criterion_Text is not the own text of the paragraph: the paragraph's font, size and colour apply to it, and no rule targets those inner spans (the committed `Replay.test.tsx` lines 143 and 145 find the id and the Criterion_Text with `getByText`). Add `<div className="replay__codebox">` around `p.replay__source` and `pre.replay__code`, with `pre.replay__code` set to `white-space: pre-wrap; overflow-wrap: anywhere` and its `span`, `del` and `ins` children unchanged. "In plain words:" and "Removed:" stay two `<p className="replay__story">` with no span.
      - `MarksPanel.tsx`: `Groups` takes a boolean prop `showLabels`, always `true` for the baseline groups. The New tests are drawn without a `<p className="replay__group-label">` when there is exactly one group of New tests, and with one label each when there are several. Marks are drawn in `viewBox="0 0 16 16"` at 16 × 16 (diamond `M8 2 L14 8 L8 14 L2 8 Z`, square `x=2 y=2 width=12 height=12`, ring `r=7.5`, cross `M5 5 L11 11 M11 5 L5 11`), keeping every `data-` attribute and `aria-label` they have. `.replay__caption` gets `min-height: 46px` and is drawn on Broken and Unnoticed only.
      - Add `data-` attributes only where a style needs one.
    - Promise and marks side by side (12.8): add no wrapper. `.replay__left` (made by task 7.6, with exactly the children `replay__text`, `replay__promise` and `replay__marks-panel`, which the committed `landing-replay-layout.e2e.ts` pins, with its `gap: 20px 28px` wide and `16px 28px` below 1024px) stays the flex-wrap container with `column-gap: 28px`. Set `.replay__promise { flex: 1.6 1 400px; margin-bottom: 4px }` (`margin-bottom: 8px` below 1024px) and `.replay__marks-panel { flex: 1 1 280px }`, both with `min-width: 0`, and no media query for 1265px. Stacked, the gap is then 20 + 4 = 24px wide and 16 + 8 = 24px narrow, and the committed row-gap tests of 7.6 stay green. The arithmetic of the design decides the rest: the row needs 400 + 280 + 28 = 708 px; at 1265 px the left column leaves 721 px (1265 − 96 page padding − 400 right column − 48 left column padding) and at 1280 px it leaves 736 px, so the row is side by side at both and wraps only when the column is narrower than 708 px. No rule adds width inside the left column. The e2e test measures the bounding boxes of the two at 1265 px and at 1280 px, and the stacked gap from the bottom of the promise to the top of the marks panel.
    - Edit `apps/viewer/src/styles/screens.css` for these rules.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-promise-marks.e2e.ts`, `apps/viewer/test/screens/landing/marks-single-file.test.tsx`, `apps/viewer/test/screens/landing/heading-parts.test.ts`, `apps/viewer/src/screens/landing-text.ts`, `apps/viewer/src/screens/landing/Replay.tsx`, `apps/viewer/src/screens/landing/PromiseBlock.tsx`, `apps/viewer/src/screens/landing/MarksPanel.tsx` and `apps/viewer/src/styles/screens.css`, subject `feat(viewer): compose the Step text, promise and marks`.
    - _Requirements: 12.8, 12.15, 12.16, 12.17, 12.18, 12.19, 12.20, 12.36; 3.9 for the single-file label_
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.8 Composition (d): "One input, two answers."
    - Follow the shared rules written under task 7.5.
    - Test first in the new file `apps/viewer/e2e/landing-witness-layout.e2e.ts`: `12.22 One input two answers starts with its heading then two columns wide, stacks narrower`; `12.23 the table right-aligns values and the fourth column is as narrow as its content`; `12.24 the opening line is one text in one element at the stated size, and its numbers have no element, font or colour of their own`; `12.25 Why nobody noticed sizes, the quoted-line box, and two paragraphs of one text each`.
    - Edit `apps/viewer/src/screens/landing/WitnessBlock.tsx`: the heading and the opening line (class `witness__opening`, renamed from `witness__story`) are direct children of `<section className="witness">` and render only when the witness exists; add `<div className="witness__columns">` holding `.witness__input` (the label and the call, only with a witness) and the new `<div className="witness__right">`, which holds the table or the two answers and the note (only with a witness) and always holds `.witness__why`. The DOM order stays heading, opening, label, call, table, note, why. Rename the claim sentence class to `witness__claim` and the two paragraphs of "Why nobody noticed" to `witness__why-paragraph`. Add `data-differs={row.differs}` on the "Bug gives" cell. The opening line, the claim sentence and the two paragraphs are each one `<p>` holding one string, with no child element; the numbers of the opening line and the "-100" of the second paragraph get no span, no `.witness__number` and no style of their own. Only the emphasised substring of the quoted line is a span, because that line is code. This task does not touch `apps/viewer/src/screens/landing-story.ts`. Every new class gets a rule in `screens.css`.
    - Edit `apps/viewer/src/styles/screens.css`: the two columns (`flex: 0 1 380px` and `flex: 1 1 420px`, gap 24px, column direction under 1024px), drop `width: 2rem` from `.witness__differs`, the ember and bold differing value, the sizes of 12.24 and 12.25. Every new class gets a rule.
    - The committed `WitnessBlock.test.tsx` uses descendant and class lookups; it must pass unedited. If it fails, stop and report.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-witness-layout.e2e.ts`, `apps/viewer/src/screens/landing/WitnessBlock.tsx` and `apps/viewer/src/styles/screens.css`, subject `feat(viewer): compose One input, two answers`.
    - _Requirements: 12.22, 12.23, 12.24, 12.25, 12.36; 5.1 for the unchanged content and order_
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.9 Composition (e): the coverage rows and the three facts
    - Follow the shared rules written under task 7.5.
    - Test first in the new file `apps/viewer/e2e/landing-coverage-layout.e2e.ts`: `12.26 the Before and After rows show an 80px label column beside the groups, and the label above them narrow`; `12.27 Seals are 20px with the stated gaps, all Seals of a row are on one line at 1280px, and no group splits`; `12.28 the three facts are equal columns of 32px gap wide and stack narrower than 768px`.
    - Edit `apps/viewer/src/screens/landing/CoverageBlock.tsx` to add `<div className="coverage__panel">` around the two seal rows and the caption, and nothing else; the heading and the line stay direct children of the section.
    - Edit `apps/viewer/src/styles/screens.css`: the Panel (`.coverage__panel`), the flex row and its label column, the 20px Seals (`.coverage__seal svg` sized by CSS, not through `CREATURE_SIZES`), the gaps, `break-inside: avoid` on the group, the three-column facts from 768px with the `border-top` and padding, and the font sizes. Add a `.coverage__criterion` rule with the visually-hidden clip pattern, so that the 14px criterion id no longer widens each cell (12.27) while the id and its text stay in the DOM and readable by assistive technology. The committed `CoverageBlock.test.tsx` passes unedited.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-coverage-layout.e2e.ts`, `apps/viewer/src/styles/screens.css` and `apps/viewer/src/screens/landing/CoverageBlock.tsx`, subject `feat(viewer): compose the coverage rows and facts`.
    - _Requirements: 12.26, 12.27, 12.28, 12.36; 6.3 for the unchanged grouping_
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.10 Composition (f): "Built inside Kiro.", "Load your own run.", the end of the page and the two page heights
    - Follow the shared rules written under task 7.5. Two items of the design are "Blocked by a committed test" and this task reflects them as follows.
      - 12.30 is built by grid placement of the five existing flat children of `.load-run`, selected by class, with no wrapper. The committed `drop-zone.test.tsx` (6.9) reads `block.children` by index, so a wrapper that groups the children would break it. From 768px: `display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); column-gap: 48px; row-gap: 20px`; `.load-run__title { grid-column: 1; grid-row: 1; align-self: end }`, `.load-run__sentence { grid-column: 1; grid-row: 2; align-self: start }`, `.drop-zone { grid-column: 2; grid-row: 1 / span 2 }`, `.load-run__privacy { grid-column: 2; grid-row: 3 }`, `.load-run__files { grid-column: 2; grid-row: 4 }`, so the left pair is centred against the drop zone. Below 768px: one column with `gap: 20px` and every `grid-column` and `grid-row` set to `auto`. The e2e test checks bounding boxes, not a DOM grouping. Say in the commit body that exact boxing is blocked by `drop-zone.test.tsx`.
      - 12.32 does not change `--section-gap`, which `tokens.design.test.ts` pins to 2.5rem, and does not set `gap: 0` (it would remove the spacing of the fallback, error and notice states). `.page__main` keeps its 40px grid gap. Under `.page[data-screen="landing"]`, give each of `.witness`, `.coverage`, `.built` and `.load-run` a `margin-top` of 56px wide and 32px narrow (40 + 56 = 96, 40 + 32 = 72), `.landing__end-row` a `margin-top` of 8px wide and 0 narrow, and `.page__main` a `padding-bottom` of 96px wide and 56px narrow. Block heading sizes use `clamp(30px, 3.4vw, 44px)` and the gaps are those of 12.32. Do not edit `tokens.css`.
    - Test first in the new file `apps/viewer/e2e/landing-end-layout.e2e.ts`: `12.29 Built inside Kiro entries are equal columns wide and stack narrower, each link holds only its link text and its description sits outside it`; `12.30 Load your own run is one Panel, two columns wide and one column narrower (grid placement of the five flat children)`; `12.31 the provenance line and Font licences share one row with a rule above`; `12.32 the block gaps, the bottom space, the block heading sizes and the line under a block heading`; `12.33 the full page height is at most 4000px at 1280x800 and at most 6800px at 375x812 on every Step`. The 12.32 side padding and content width are checked by task 7.5 and are not repeated here.
    - Make no edit to `apps/viewer/src/screens/landing/BuiltInKiro.tsx`: the link and its description are already siblings (`<li className="built__entry"><a>{linkText}</a><p className="built__description">{description}</p></li>`), so 12.29 is met by CSS alone. The committed `BuiltInKiro.test.tsx` passes unedited.
    - Edit `apps/viewer/src/screens/Landing.tsx` to add `<div className="landing__end-row">` around the provenance line and the `FontLicences` call, and nothing else. The committed `block-order.test.tsx` and `demo-links.test.tsx` locate these by text and by `closest`, so they pass unedited. Do not add a digit literal to `Landing.tsx` (the sealed `cross-cutting.test.tsx` scans it).
    - Edit `apps/viewer/src/styles/screens.css` and `apps/viewer/src/styles/layout.css` for the rules above and for `.built__entries`, `.built__entry`, `.load-run` and `.landing__end-row`. Do not edit `tokens.css`.
    - If this task needs a change that conflicts with another committed test, stop, name the test and report.
    - Verification of 12.35 and 12.36 for the whole composition: run the sealed non-Landing design tests, `class-rules.test.ts`, `creature-sizes-table.test.ts`, `tokens.design.test.ts`, `layout-rules.test.ts`, `cross-cutting.test.tsx` (3.6 and 10.4), `drop-zone.test.tsx`, `block-order.test.tsx` and `Replay.design.test.tsx` unedited and see them pass, and confirm that `CREATURE_SIZES` is unchanged in `git diff` across tasks 7.5 to 7.12.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-end-layout.e2e.ts`, `apps/viewer/src/screens/Landing.tsx`, `apps/viewer/src/styles/screens.css` and `apps/viewer/src/styles/layout.css`, subject `feat(viewer): compose the end of the Landing and its page heights`.
    - _Requirements: 12.29, 12.30, 12.31, 12.32 (block gaps, bottom space, heading sizes), 12.33, 12.35, 12.36_
    - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` both pass, both run by this task_

  - [x] 7.11 Redraw the Seals so that they read at 20 px
    - Follow the shared rules written under task 7.5, except that this task has no browser test of its own.
    - Tests first in the new file `apps/viewer/test/ui/seal-drawing.test.tsx`, rendering `SealDrawing` (directly or through `SealGrid`) for the five kinds: `12.37 closed is one filled circle, centre 32 32, radius 27, with no stroke`; `12.37 cracked is one circle with stroke 5 and no fill, and one path through (35.6, 5), (24.8, 24.8), (39.2, 35.6), (26.6, 59) with stroke 5 and round caps and joins`; `12.37 skipped is one circle with stroke 5 and no fill, and one path from (18, 32) to (46, 32) with stroke 6 and round caps`; `12.37 empty is one circle with stroke 5, no fill and strokeDasharray 9 6.42`; `12.37 unrecognised keeps the diamond path with stroke 3 and takes its colour from the COLOUR table, without naming a token`; `12.37 the four other kinds use the fill or stroke token the requirement names (guarded verdigris, unguarded ember, set aside mist, no bug planted mist), through the COLOUR table only`; `12.37 every Seal keeps width and height 64, the viewBox 0 0 64 64, class seal__drawing and its data-seal value`; `12.37 no Seal uses opacity, fillOpacity, a gradient or a filter`; `12.37 the five kinds are pairwise different once every var(--…) colour is replaced by one placeholder`. The task reads the committed seal tests (`SealGrid.test.tsx`, `SealGrid.design.test.tsx`, `criterion-text.test.tsx`, `CoverageBlock.test.tsx`, `creature-sizes-table.test.ts`, `no-raw-colour.test.ts`) and edits none of them.
    - Change only the `switch` in `SealDrawing` in `apps/viewer/src/screens/verdict/SealGrid.tsx`, to the shapes of criterion 12.37. The `Kind` type, the `COLOUR` table, the class `seal__drawing`, the attributes (`viewBox`, `width`, `height`, `aria-hidden`, `focusable`) and every `data-seal` value stay as they are. Use the tokens of the `COLOUR` table only, so `no-raw-colour.test.ts` still passes.
    - Before the commit, run `npm run check` and the browser suite once, through the npm script (`npm run test:browser -w trick-or-test-viewer`). IF a committed test reads a Seal shape and fails, stop, name that test and report to the owner. Do not edit it.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/test/ui/seal-drawing.test.tsx` and `apps/viewer/src/screens/verdict/SealGrid.tsx`, subject `feat(viewer): redraw the Seals so that they read at 20 px`.
    - _Requirements: 12.37, 12.27, 12.11_
    - _Validation: `npm test -w trick-or-test-viewer -- test/ui/seal-drawing.test.tsx` passes_

  - [ ] 7.12 Finish the spacing of the Landing
    - Follow the shared rules written under task 7.5. The design's "Finish" section is the authority for the selectors and the rules of items a to i; read it before writing the test.
    - Test first in the new file `apps/viewer/e2e/landing-finish.e2e.ts`, with one test per item of criterion 12.38. Every name starts with `12.38`: `12.38 a the three fact headings are level, the fact text starts at most 8px under its heading, the facts start 24 to 32px under the Seals panel, and the changed code has border 0, a transparent background, padding 0 and wraps`; `12.38 b the Field header is left-aligned over row labels with left padding 0, and at 375px no field name or header breaks inside a word or onto a second line and scrollWidth is at most 375`; `12.38 c the labels "The promise" and "N tests" have tops within 2px side by side, and the promise has 10px above and below its code box`; `12.38 d the line under the Step heading starts 8px under the heading on each Step, and the heading zone keeps 96px`; `12.38 e the caption under the plate has the computed colour of the bone token`; `12.38 f each footer link and the link Plain view are at least 44px high, and the two hunt links are 12px apart`; `12.38 g the three links under Why nobody noticed are in text of 14px and share one row at 1280px, with the 20px gap of 12.25 unchanged`; `12.38 h the header starts at the top with padding-top and margin-top 0 at 375, 768 and 1280px, and at 1280x800 the plate frame bottom is at or above 776px`; `12.38 i under 768px the three toggles have the same height, each at least 44px`. Run it and see it fail for the right reason before any style change.
    - Then change `apps/viewer/src/styles/screens.css` and `apps/viewer/src/styles/layout.css` only, with the rules of the design's "Finish" section. Change no component, no token and no other file. Add no animation or transition, no colour outside `tokens.css`, no inline `style` attribute and no font size under 14 px.
    - Item g: the three links under "Why nobody noticed" are in text of 14 px and share one row at 1280 px, with the 20 px gap of 12.25 unchanged (the 14 px is the text size, not a distance between the links). The owner has approved `letter-spacing: -0.01em` on `.witness__links a`, because 14 px alone does not fit; apply it as the design says. IF the three links still do not share one row, stop, report the measured widths to the owner and change nothing else for that item.
    - IF a committed test blocks an item, stop, name the test and the item, and report to the owner. This includes the committed e2e files of tasks 7.5 to 7.10 and the page-height limits of criteria 12.14 and 12.33, which this task re-runs because the items add and remove height. Never edit a committed test.
    - Run `npm run check` and `npm run test:browser -w trick-or-test-viewer` yourself, through the npm script, and see both pass before the commit.
    - Commit with the chain of the conventions, staging exactly `apps/viewer/e2e/landing-finish.e2e.ts`, `apps/viewer/src/styles/screens.css` and `apps/viewer/src/styles/layout.css`, subject `feat(viewer): finish the spacing of the Landing`.
    - _Requirements: 12.38, 12.14, 12.33, 12.36_
    - _Validation: `npm run check` passes_

- [ ] 8. Checkpoint - Group 1 complete
  - Run `npm run check` at the root, then `npm run test:browser -w trick-or-test-viewer`. Both must pass. If a sealed test or an existing Browser_Suite test (`screenshots.e2e.ts`, `prime-fixture.e2e.ts`, `overflow.e2e.ts`, `reduced-motion.e2e.ts`, `console-and-network.e2e.ts`) fails, stop, name it and report to the owner under the sealed-test convention.
  - Make no commit and take no screenshot. The owner takes the screenshots and compares them with `.trickortest/mockups/`, then merges Group 1.
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 10.9, 11.4, 11.5, 12.33, 12.34_
  - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` pass_

- [ ] 9. Group 2 start: retire the font licence test
  - [ ] 9.1 Delete the font licence test file and nothing else
    - Start from the updated main branch once the owner has merged Group 1. Delete `apps/viewer/test/fonts/font-licences.test.tsx` with the file delete tool and change nothing else.
    - The commit holds only this deletion. Its subject is `test(viewer): retire the two-licence font test`. Its body names the file and the bestiary-viewer criteria it guarded (10.3, 12.16) and says that task 10.1 of the `bestiary-story` spec writes the three-licence test in a new file.
    - _Requirements: 11.2, 11.5_
    - _Validation: `npm run check` passes with this commit applied_

- [ ] 10. Typography
  - [ ] 10.1 Add IBM Plex Sans, the third licence and the group-2 licence sentence
    - At install time run `npm view @fontsource/ibm-plex-sans time` and confirm that 5.3.0 was published at least 14 days before today. If it was not, stop and report to the owner. Then add `@fontsource/ibm-plex-sans` at the exact version 5.3.0 to `dependencies` of `apps/viewer/package.json` and run `npm install`. The files of the commit are `apps/viewer/package.json`, the root `package-lock.json` (changed by `npm install`, never by hand) and the files below. The commit body states the 14-day check and the reason: it bundles IBM Plex Sans for running prose from our own origin, together with its SIL Open Font License text.
    - Tests first in the new file `apps/viewer/test/fonts/font-licences.test.tsx`: `8.4 three licence headings IM Fell English, JetBrains Mono and IBM Plex Sans, and three SIL Open Font License texts`; `8.4 the sentence reads The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under the SIL Open Font License 1.1.`; `8.5 no remote font URL in index.html or any css under src`; `8.5 there is no public/fonts directory`; `8.1 the dependency is the exact version 5.3.0 in dependencies`; `8.3 only the weights 400 and 600 are imported`.
    - Add the two imports `latin-400.css` and `latin-600.css` to `src/fonts/fonts.ts`, the `ibmPlexSansLicence` export to `src/fonts/licences.ts`, the third heading, `<pre>` and the new sentence to `src/app/FontLicences.tsx`, and the `--font-prose` custom property to `src/styles/tokens.css` as a new custom property with a generic `sans-serif` fallback. Keep `--font-display`, `--font-data` and every existing token value unchanged.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 10.1, 10.5, 10.10_
    - _Validation: `npm test -w trick-or-test-viewer -- test/fonts/font-licences.test.tsx` passes_

  - [ ] 10.2 Apply the prose font to the Replay blocks
    - Test first in `apps/viewer/test/styles/prose-font.test.ts`, reading the style sheets as text: `8.2 the .replay, .witness and .coverage prose rules use var(--font-prose)`; `8.2 numerals, Code_Block and labels keep var(--font-data) and titles keep var(--font-display)`; `8.6 the --font-prose value ends with a generic sans-serif fallback`; `10.5 no hex, rgb(, hsl(, gradient, box-shadow, text-shadow, filter or url( was added`; `10.6 no font size under 14 CSS pixels was added`.
    - Edit `src/styles/screens.css` only, adding the `font-family` declarations to the prose classes that task 6 created.
    - _Requirements: 8.2, 8.6, 10.5, 10.6, 10.7_
    - _Validation: `npm test -w trick-or-test-viewer -- test/styles/prose-font.test.ts` passes_

- [ ] 11. Colour discipline
  - [ ] 11.1 Confine the amber token to the Lock_Log label
    - Tests first in the new file `apps/viewer/test/styles/amber-only-lock-log.test.ts`, reading the sources with comments stripped: `9.1 the TypeScript colour table keeps its amber entry and no other TypeScript line reads it`; `9.1 in the style sheets under src/styles var(--amber) appears only in rules whose selector starts with .hunt__blocked`; `9.2 LIT_EYE_COLOR is the ember token`; `9.3 a plain link at rest is bone and underlined, and on hover its underline is 2px thick with no colour change`; `9.4 the focus ring is bone and keeps its width`; `9.5 the dragging drop zone border is bone and the resting border is unchanged`; `9.6 the unrecognised seal is bone and other seal statuses are unchanged`; `9.7 the Plain_View header hover is bone`; `10.5 the values in tokens.css are unchanged`.
    - Apply the edits of the design in one commit: `bestiary/creature.config.ts` `LIT_EYE_COLOR` to the ember token (the `amber` entry of the table stays); `styles/base.css` link colour bone, underlined at rest, hover `text-decoration-thickness` 2px, and the `:focus-visible` outline colour bone; `styles/controls.css` dragging border; `styles/layout.css` unrecognised seal border; `screen/verdict/SealGrid.tsx` lookup value; `styles/screens.css` `.table-scroll th button:hover`; and the doc comment of `screens/Hunt.tsx`, reworded so it does not name the token. Leave `.hunt__blocked` and `tokens.css` as they are. Do not touch `.kiro/steering/bestiary.md` in this commit.
    - The sealed tests `hunt-blocked-colour.test.ts`, `Hunt.blocked.test.tsx`, `Hunt.design.test.tsx` and `creature.states.test.ts` must still pass unedited. If any sealed test fails, stop and report.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.9, 10.5_
    - _Validation: `npm test -w trick-or-test-viewer -- test/styles/amber-only-lock-log.test.ts` passes_

  - [ ] 11.2 Amend `bestiary.md`: amber marks the Lock_Log only
    - In `.kiro/steering/bestiary.md`, change only the `--amber` row of the colour token table so that it states amber marks the Lock_Log "blocked" label and nothing else. The commit changes only that file, uses scope `docs`, and is not the commit of 11.1.
    - _Requirements: 9.8, 10.10_
    - _Validation: `npm run check` passes_

- [ ] 12. Checkpoint - Group 2 complete
  - Run `npm run check` at the root, then `npm run test:browser -w trick-or-test-viewer`. Both must pass. On any failure of a sealed test, stop and report.
  - Make no commit and take no screenshot. The owner takes the screenshots and compares them with the mockups, then merges Group 2.
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 8.6, 9.9, 10.9, 11.4, 11.5_
  - _Validation: `npm run check` and `npm run test:browser -w trick-or-test-viewer` pass_

- [ ] 13. Record the after-size
  - [ ] 13.1 Measure the transferred size and fill in the design
    - After task 12 passes, run `npm run build -w trick-or-test-viewer`. Recreate `.trickortest/measure-transfer.mjs` with the file editing tools if it is missing, and run it in `landing-after` mode: it sums raw and gzip bytes (default level 6) of the files the `#/` route requests, namely `index.html`, the emitted assets of the shell, the three fonts of the Viewer spec plus the IBM Plex Sans fonts, and both committed Demo_Runs (`before` and `after`, three files each). It lists no story file, because the page makes no story request and the story is part of the JS bundle.
    - Fill the "After" table of the "Transferred size" section of `.kiro/specs/bestiary-story/design.md` with the measured rows and totals, in the same shape as the "Before" table, and add the date and the commit it was measured at. Do not estimate any figure; if a file cannot be measured, say so in its row.
    - Remove the scratch script and output. Make no commit: the edit to `design.md` stays in the working tree for the owner to commit with the spec documents.
    - _Requirements: 8.5, 10.1, 10.10_
    - _Validation: `npm run check` passes, and the After table holds no blank row_

## Notes

- Every task is required. The four browser tests (7.1 to 7.4), the eight composition tasks of Requirement 12 (7.5 to 7.12; 7.5 to 7.10 and 7.12 each have their own browser test written first, and 7.11 has the unit test `test/ui/seal-drawing.test.tsx`; each runs `npm run check` and `npm run test:browser -w trick-or-test-viewer` itself) and every property test (Properties 1 to 14, written in tasks 2.1, 3.1, 3.2, 3.4, 3.5, 3.6, 3.7, 3.8 and 3.9) are required, never optional.
- Property numbers refer to the Correctness Properties of `design.md`: 1 topology, 2 determinism, 3 absent option, 4 closed-eye differs, 5 mark partition, 6 diff round trip, 7 pluralisation, 8 ghost never the Star, 9 witness rows, 10 holes, 11 safe links, 12 score branch, 13 count phrase, 14 promise line.
- Group 1 is tasks 1 to 8. Group 2 is tasks 9 to 13 and starts only after the owner has merged Group 1. Each group is one pull request that the owner merges.
- No task commits `requirements.md`, `design.md` or `tasks.md`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["3.4"] },
    { "id": 6, "tasks": ["3.5"] },
    { "id": 7, "tasks": ["3.6"] },
    { "id": 8, "tasks": ["3.7"] },
    { "id": 9, "tasks": ["3.8"] },
    { "id": 10, "tasks": ["3.9"] },
    { "id": 11, "tasks": ["4.1"] },
    { "id": 12, "tasks": ["4.2"] },
    { "id": 13, "tasks": ["5.1"] },
    { "id": 14, "tasks": ["5.2"] },
    { "id": 15, "tasks": ["6.1"] },
    { "id": 16, "tasks": ["6.2"] },
    { "id": 17, "tasks": ["6.3"] },
    { "id": 18, "tasks": ["6.4"] },
    { "id": 19, "tasks": ["6.5"] },
    { "id": 20, "tasks": ["6.6"] },
    { "id": 21, "tasks": ["6.7"] },
    { "id": 22, "tasks": ["6.8"] },
    { "id": 23, "tasks": ["7.1"] },
    { "id": 24, "tasks": ["7.2"] },
    { "id": 25, "tasks": ["7.3"] },
    { "id": 26, "tasks": ["7.4"] },
    { "id": 27, "tasks": ["7.5"] },
    { "id": 28, "tasks": ["7.6"] },
    { "id": 29, "tasks": ["7.7"] },
    { "id": 30, "tasks": ["7.8"] },
    { "id": 31, "tasks": ["7.9"] },
    { "id": 32, "tasks": ["7.10"] },
    { "id": 33, "tasks": ["7.11"] },
    { "id": 34, "tasks": ["7.12"] },
    { "id": 35, "tasks": ["9.1"] },
    { "id": 36, "tasks": ["10.1"] },
    { "id": 37, "tasks": ["10.2"] },
    { "id": 38, "tasks": ["11.1"] },
    { "id": 39, "tasks": ["11.2"] },
    { "id": 40, "tasks": ["13.1"] }
  ]
}
```
