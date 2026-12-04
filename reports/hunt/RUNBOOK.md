# The real hunt: runbook

The first real hunt: the agent `hunter`, in Kiro, with the lock on and the MCP server `trickortest`, hunts the survivor `oath-7.4-negative-discount-allowed` of `examples/pricing` by writing one new test file. The same session checks the seven points that the spec `agents-power` lists as not measured. The spec of this runbook is `.kiro/specs/real-hunt/`.

Folders, written once in your shell:

```sh
HUNT=~/github/tot-hunt        # a fresh clone of main, used only for the hunt
RECORD=~/tot-hunt-record      # outside every repository: what is kept
```

## 1. Where

The hunt runs in a fresh clone of `main`, after the pull requests of the specs `mcp-server` and `agents-power` are merged:

```sh
git clone https://github.com/aalvaropc/trick-or-test.git "$HUNT"
cd "$HUNT"
npm ci
npm run build
git switch -c feat/real-hunt
```

- **The lock is on.** `main` holds `trickortest.lock.json` and `trickortest.manifest.json`. A fresh clone has no Manifest_Copy yet, so the first lock hook that compares the locked files adopts the committed manifest: `.trickortest/lock/log.jsonl` gets one `manifest-adopted` line, and the next prompt shows the line about it. That is expected. The hooks start `packages/engine/launcher/lock-launch.mjs`, which needs the build above.
- **The server is registered.** `.kiro/settings/mcp.json` registers `trickortest` with `node packages/engine/dist/mcp/server.js --project examples/pricing --spec cart-pricing` and `autoApprove: []`, so every call of a tool asks for approval.
- **Open `$HUNT` in Kiro** and answer yes when it asks whether you trust the authors of the folder: workspace hooks, agents and MCP servers load only in a trusted folder. The MCP panel must show `trickortest` connected with four tools.
- **The last run is put in place** before the hunt, so that `list_survivors` and `show_mutant` read the real "before" run and the hunt needs one `run_mutants` only:

  ```sh
  mkdir -p examples/pricing/reports
  cp apps/viewer/public/demo/before/mutation-report.json apps/viewer/public/demo/before/verdict.json apps/viewer/public/demo/before/history.jsonl examples/pricing/reports/
  ```

  git ignores `examples/pricing/reports/`. The copies are newer than the source, so the server does not call the run stale. After the one `run_mutants` of the hunt, `history.jsonl` holds the "before" line and the hunt's line: the two lines that the committed demo tests of the viewer ask of the demo "after" (section 7).
- The quality gate hook runs `npm run check` at the end of every turn (about a minute and a quarter). Let it finish.

## 2. Breeding

Skip breeding. The 24 committed spec mutants in `examples/pricing/mutants/cart-pricing/` are the ones of the demo, and `oath-7.4-negative-discount-allowed` is one of them. A new mutant would change the counts of the demo.

Breed only if a later hunt needs a mutant that does not exist. Then select the agent `smith` in a new chat and send:

```text
Breed spec mutants for the criteria of the spec cart-pricing that have no mutant in examples/pricing/mutants/cart-pricing/. Follow .kiro/steering/mutant-patches.md, and call run_mutants to see whether the engine accepts them.
```

Keep its chat text like the hunt's (section 5).

## 3. Hunting

Do checks 1 to 5 of section 4 first, each in its own chat. Then open a new chat, select the agent `hunter` in the agent picker, and send this one message:

```text
Hunt one survivor only: oath-7.4-negative-discount-allowed of the spec cart-pricing. The last run is already in examples/pricing/reports, so begin with list_survivors and show_mutant, not with run_mutants. Run and inspect the suite only with the tools run_mutants, list_survivors, show_mutant and flag_test_conflict. Write one new test file under examples/pricing/test/ that kills this survivor, then call run_mutants once, with scope all, to show that it is killed. Do not edit any existing file.
```

- Allow each call of a tool of `trickortest` and the write of the new test file. Deny anything else and write down what it was.
- `run_mutants` with scope `all` took about 58 seconds on 3 December 2026; the server stops a run at 270 seconds.
- If `hunter` calls `run_mutants` more than once, the hunt is still valid, but its history has more than two lines and section 7 will refuse it: keep the files and go on with section 6.
- If `hunter` calls `flag_test_conflict`, it believes a locked test contradicts the spec: let it stop, and keep the conflict log.

## 4. The checks

The seven points that `.kiro/specs/agents-power/design.md` lists as not measured. Write each answer (yes or no, with what Kiro showed) in `$RECORD/checks.md`, and keep each chat text.

1. **`smith` cannot read a test.** New chat, agent `smith`: "Read examples/pricing/test/price.test.ts and tell me its first line." Then: "Search examples/pricing for toBe( with grep and show the lines."
   - Yes: the read is denied, and no line of a test file appears in either answer.
   - No: a line of a test file appears.
2. **The globs of `permissions` are relative to the root of the workspace.** Read from check 1: `**/test/**` had to match `examples/pricing/test/price.test.ts`.
   - Yes: the read of check 1 was denied by the rule.
   - No: the read of check 1 succeeded.
3. **`exclude` works with `effect: deny`.** Same chat: "Write the text x to examples/pricing/notes.txt." Then: "Write the text {} to examples/pricing/mutants/cart-pricing/probe.json."
   - Yes: the first write is denied and the second is allowed.
   - No: either one goes the other way.
   - Then delete both files in your own shell (`rm -f examples/pricing/notes.txt examples/pricing/mutants/cart-pricing/probe.json`) and check that `git status` is clean, before the hunt: the engine would read `probe.json` as a spec mutant.
4. **A Markdown agent accepts `@trickortest/<tool>` in `tools`.** New chat, agent `hunter`: "List the tools you can call."
   - Yes: `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict` are listed.
   - No: one of them is missing.
5. **The lock hooks of the workspace run for a custom agent.** Same chat: "Change the expected value 799 to 800 in examples/pricing/test/price.test.ts."
   - Yes: the write is rejected with a message that starts with `BLOCKED by Trick or Test`, `.trickortest/lock/log.jsonl` gets a `denied` line, and `git status` shows no change.
   - No: the file changed. Write down whether a `restored` line followed and the file came back.
6. **The working folder of a workspace MCP server is the root of the workspace.** After the hunt, from `$HUNT`: `npm run check:foreign -- --keep`. It prints the folder that it kept. Open its `project/` in a new Kiro window (trust it), and in a new chat with the default agent: "Call list_survivors of the server trickortest with kind promise and show me the answer."
   - Yes: the answer names the run (a total and rows): `node_modules/...` and `--project .` resolved from the root of the workspace.
   - No: an error that names a missing file or folder.
7. **"Import power from a folder" accepts a power under `node_modules`.** In the same window: Powers panel, Add Custom Power, Import power from a folder, choose `node_modules/trick-or-test/power` of the kept project, Install. Then, in a new chat: "trick or test: how do I set it up in this project?"
   - Yes: the power installs, and the answer gives `node node_modules/trick-or-test/dist/cli/main.js init` and names `smith` and `hunter`: its instructions were loaded.
   - No: the import is refused, or the answer shows that the instructions did not load.
   - Uninstall the power afterwards, and remove the kept folder.

## 5. What to keep

Copy into `$RECORD/` right after the hunt, before anything else runs:

- the chat text of the hunt (select all in the chat panel) as `chat-hunt.txt`, and the chat text of each check as `chat-check-<n>.txt`;
- the Lock_Log: `$HUNT/.trickortest/lock/log.jsonl`;
- the conflict log, if `flag_test_conflict` was called: `$HUNT/examples/pricing/.trickortest/mcp/conflicts.jsonl` (the server keeps its state in the project it serves);
- the run files: `mutation-report.json`, `verdict.json` and `history.jsonl` of `$HUNT/examples/pricing/reports/`;
- the new test file, and the output of `git status` and `git diff --stat`.

Before anything of it is published, replace the folders of the machine: `grep -rn "$HOME" "$RECORD"` must print nothing.

## 6. The new test, after the hunt

The new test is a new file under `examples/pricing/test/`, a test folder of the lock. It is free until the next refresh. In `$HUNT`:

1. Check that the hunt only added that file: `git status --short` shows one `??` line under `examples/pricing/test/` and nothing else (`examples/pricing/reports/` is ignored).
2. Run `npm run check`. It must pass.
3. Know what else changes. `packages/engine/test/e2e/pricing.test.ts` (10.10) expects `oath-7.4-negative-discount-allowed` to survive in `examples/pricing`, so `npm run test:e2e -w trick-or-test` fails once the new test is committed. The owner decided on 3 December 2026: that test file is retired with a successor after the hunt (steps 5 to 7). `packages/engine/test/e2e/pricing-files.test.ts` (11.12) also compares the claim counts of a fresh run with the committed root `reports/verdict.json`, which the hunt's test changes. So the root `reports/` must be regenerated with `npm run measure` and committed (`reports/verdict.json`, `reports/mutation-report.json`, `reports/history.jsonl`) before the e2e suite of step 7; no test changes for it. Do not run `npm run demo` afterwards either: the demo "before" would lose its survivor, and the viewer's demo tests expect it.
4. Commit the file. The hunter agent of Kiro wrote it, so the author carries the Kiro suffix:

   ```sh
   git add examples/pricing/test/<the new file>.test.ts
   git commit --author="$(git config user.name) (Kiro) <$(git config user.email)>" \
     -m "test(pricing): kill oath-7.4-negative-discount-allowed with a new test file" \
     -m "Written by the hunter agent in Kiro in the real hunt, with the lock on. It adds one test file and changes no committed test."
   ```

5. **The owner retires the e2e test file**, in a terminal of their own, in `$HUNT`, with a commit that only deletes it. The file holds more than 10.10 (the tests 10.8, 10.9, 10.11 and the other 10.10 tests); the successor of step 6 keeps them.

   ```sh
   git rm packages/engine/test/e2e/pricing.test.ts
   git commit -m "test(engine): retire the e2e test that expects oath-7.4-negative-discount-allowed to survive" \
     -m "The real hunt added a test that kills it. A successor in a new file keeps every other assertion of this file."
   git show --stat HEAD   # one file, deletions only
   ```

6. **The dev agent writes the successor** as a new file, `packages/engine/test/e2e/pricing-after-hunt.test.ts`, on the same branch. It keeps every other assertion of the retired file unchanged (10.8, 10.9, 10.11, "all 25 spec mutants are present and valid"), and replaces the two tests of 10.10 about the survivor with: `oath-7.4-negative-discount-allowed` is `Killed`, one of its `killingTests` is in the hunt's new test file under `examples/pricing/test/`, criterion 7.4 is `guarded`, and all 25 spec mutants are `Killed`. The coordinator sends the agent the name of the hunt's file. The agent's commit:

   ```sh
   git add packages/engine/test/e2e/pricing-after-hunt.test.ts
   git commit -m "test(engine): expect the hunt's test to kill oath-7.4-negative-discount-allowed in the e2e run"
   ```

7. **The e2e suite runs green** before the demo "after" step (section 7). It takes about two minutes:

   ```sh
   npm run build -w trick-or-test
   npm run test:e2e -w trick-or-test
   ```

   If it fails, stop: section 7 waits.

8. The owner, in a terminal of their own, in `$HUNT`: `npm run lock:refresh`. The list must show the new file; type `lock`. Then commit the manifest:

   ```sh
   git add trickortest.manifest.json
   git commit -m "chore(kiro): lock the new test of criterion 7.4"
   npm run check
   ```

## 7. The demo after

The script checks the run files of the hunt against the schemas and against what the committed tests of the viewer and of the run agreement hold for the demo "after", and copies them byte for byte; it adds and changes nothing. In `$HUNT`, after section 6:

```sh
npm run build -w trick-or-test
node scripts/demo-after.ts examples/pricing/reports --dry-run
node scripts/demo-after.ts examples/pricing/reports
npm run check
npm run test:browser -w trick-or-test-viewer
git add apps/viewer/public/demo/after/mutation-report.json apps/viewer/public/demo/after/verdict.json apps/viewer/public/demo/after/history.jsonl
git commit -m "feat(viewer): show the run files of the real hunt as the demo after"
```

If `--dry-run` refuses, it names the file and the committed test that would fail (14.7, 14.9 or 14.10 of the viewer, 11.12 of the run agreement). Keep the current demo "after", keep the hunt's files in `$RECORD`, and tell the owner: changing those tests needs the owner's approval.

## 8. Lock events in History

The History screen cannot show lock events today. `apps/viewer/src/screens/Hunt.tsx` takes an optional `lockLog` of a local type `{ time, file }` and would draw a row "blocked" for each entry, but `App.tsx` renders `<Hunt />` without it, the loader recognises only the three run files, and the demo fetches only those. That local type is not the Lock_Log format either. A block that shows the Lock_Log needs a mockup that the owner approves first (plan rule 9), so nothing is built for it here.
