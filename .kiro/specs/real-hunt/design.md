# Design Document: The Real Hunt

## Overview

Two pieces: a runbook that the coordinator follows in Kiro, and a script that copies the Run_Files of the hunt into the viewer's demo "after" after checking them. Nothing here runs Kiro.

## Where the Hunt_Run_Files come from

The MCP server of this repository is registered with `--project examples/pricing --spec cart-pricing` (`.kiro/settings/mcp.json`). `run_mutants` runs the audit there, and the audit writes the Run_Files to `examples/pricing/reports/` (git ignores that folder). Each call appends one line to `history.jsonl`, so the history of the hunt starts with the first `run_mutants` of the hunt.

The demo "after" is today a `measure` run of a copy of `examples/pricing` with a guard test written by hand (`scripts/demo/after/guard-7.4.test.ts`), and its `history.jsonl` starts with a copy of the "before" record (`scripts/demo.ts`). After the hunt, the demo "after" becomes the Hunt_Run_Files as they are: the script adds no record and changes no field.

## The Demo_After_Script

```ts
// scripts/demo-after-core.ts (pure)
export const RUN_FILES = ["mutation-report.json", "verdict.json", "history.jsonl"] as const;
export const SURVIVOR = "oath-7.4-negative-discount-allowed";
export const SPEC = "cart-pricing";
export type Texts = Partial<Record<(typeof RUN_FILES)[number], string>>;
export type Check = { ok: true; survivorStatus: string | null } | { ok: false; file: string; reason: string };
export const checkHuntRunFiles = (texts: Texts, schemas: RunSchemas): Check;
```

`scripts/demo-after.ts` reads the texts, calls `checkHuntRunFiles` with the schemas of `trick-or-test/report`, and on success copies each file with `copyFileSync` to `apps/viewer/public/demo/after/`. `--dry-run` stops before the copy. The status printed is the `status` of Survivor_7_4 in `mutation-report.json` (for example `Killed` or `Survived`).

## The answer on History

`apps/viewer/src/screens/Hunt.tsx` takes an optional prop `lockLog` of a local type `{ time, file }` and draws a row "blocked" for each entry. `App.tsx` renders `<Hunt />` without it, the loader recognises only the three Run_Files, and the demo fetches only those. So the History screen cannot show lock events today. A block for them needs a mockup approved by the owner (plan rule 9), so this spec stops there.

## Testing strategy

- `scripts/demo-after.test.ts`: the checks on the committed demo files (a valid set), a missing file, a file that does not parse, another spec, a verdict newer than the history, a report without Survivor_7_4; the command with `--dry-run` on a copy under `os.tmpdir()`, and a failing set that writes nothing.
- `scripts/hunt-runbook.test.ts`: each item of Requirement 1 in the runbook, no absolute path, the row in `tech.md`.
