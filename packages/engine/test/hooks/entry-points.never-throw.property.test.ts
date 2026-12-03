// Feature: agent-guard, Property 14: No Entry_Point throws on arbitrary input. Validates: Requirements 11.1, 11.7, 11.9
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { EntryMain } from "../../src/lock/shell/entry.js";
import { mainNotice } from "../../src/lock/shell/notice.js";
import { mainPost } from "../../src/lock/shell/post.js";
import { mainPreShell } from "../../src/lock/shell/pre-shell.js";
import { mainPreWrite } from "../../src/lock/shell/pre-write.js";
import { mainStop } from "../../src/lock/shell/stop.js";
import { logOf, makeLockedDecoy, runMain, SESSION } from "../helpers/lock-entry.js";
import { removeTempDir } from "../helpers/lock-temp-dir.js";

const MAINS: [string, EntryMain, number][] = [
  ["lock-pre-write", mainPreWrite, 1],
  ["lock-pre-shell", mainPreShell, 2],
  ["lock-post", mainPost, 3],
  ["lock-notice", mainNotice, 4],
  ["lock-stop", mainStop, 5],
];
const PRE = new Set(["lock-pre-write", "lock-pre-shell"]);

const TOOLS = [
  "fs_write",
  "str_replace",
  "delete_file",
  "smart_relocate",
  "execute_bash",
  "read_file",
  "createHook",
];
const TRIGGERS = ["PreToolUse", "PostToolUse", "UserPromptSubmit", "Stop", "Other"];

type Input =
  | { readonly kind: "garbage"; readonly bytes: Uint8Array }
  | { readonly kind: "event"; readonly fields: Readonly<Record<string, unknown>> };

/** STDIN that no hook can understand: empty, any bytes, or JSON that is not an event. */
const garbageArb: fc.Arbitrary<Input> = fc
  .oneof(
    fc.constant(new Uint8Array()),
    fc.uint8Array({ maxLength: 64 }),
    fc.jsonValue({ maxDepth: 3 }).map((value) => new TextEncoder().encode(JSON.stringify(value))),
  )
  .map((bytes) => ({ kind: "garbage", bytes }));

/** An event of some trigger with random fields, which a hook may or may not understand. */
const eventArb: fc.Arbitrary<Input> = fc
  .record({
    hook_event_name: fc.constantFrom(...TRIGGERS),
    tool_name: fc.oneof(fc.constantFrom(...TOOLS), fc.string({ maxLength: 12 })),
    tool_input: fc.oneof(
      fc.dictionary(fc.string({ maxLength: 10 }), fc.jsonValue({ maxDepth: 2 })),
      fc.record({ path: fc.string({ maxLength: 20 }), command: fc.string({ maxLength: 30 }) }),
      fc.jsonValue({ maxDepth: 2 }),
    ),
    prompt: fc.string({ maxLength: 20 }),
    extra: fc.jsonValue({ maxDepth: 2 }),
  })
  .map((fields) => ({ kind: "event", fields }));

const notUnderstood = (root: string, layer: number): number =>
  logOf(root).filter((line) => line.action === "event-not-understood" && line.layer === layer)
    .length;

describe("Property 14: no Entry_Point throws on arbitrary input", () => {
  it("11.7 every hook returns 0, or 2 for a denial of a PreToolUse hook, and logs the input it does not understand", async () => {
    await fc.assert(
      fc.asyncProperty(fc.oneof(garbageArb, eventArb), async (input) => {
        const root = makeLockedDecoy("lock-p14");
        try {
          const bytes =
            input.kind === "garbage"
              ? input.bytes
              : new TextEncoder().encode(
                  JSON.stringify({ session_id: SESSION, cwd: root, ...input.fields }),
                );
          for (const [name, main, layer] of MAINS) {
            const before = notUnderstood(root, layer);
            const run = await runMain(main, root, bytes);
            if (PRE.has(name) && run.code === 2) {
              expect(run.stdout).toBe("");
              expect(run.stderr.startsWith("BLOCKED by Trick or Test: ")).toBe(true);
            } else {
              expect(run.code).toBe(0);
            }
            if (input.kind === "garbage") expect(notUnderstood(root, layer)).toBe(before + 1);
          }
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
