// Feature: agent-guard, Property 11: Stop never exits non-zero and blocks only for a pending notice or a due Blocked message. Validates: Requirements 7.2, 7.4, 7.12, 8.1, 8.3, 8.7, 8.8, 8.9
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { blockedMessage, stopBlockDecision } from "../../src/lock/core/messages.js";
import { noticeText } from "../../src/lock/core/notice.js";
import { mainStop } from "../../src/lock/shell/stop.js";
import { LOCK_DIR } from "../helpers/lock-decoy-state.js";
import {
  logOf,
  makeLockedDecoy,
  plantBlocked,
  plantNotice,
  runMain,
} from "../helpers/lock-entry.js";
import {
  change,
  divergeCopy,
  dropStoreOf,
  removeManifests,
  stopEvent,
} from "../helpers/lock-layer3.js";
import { removeTempDir } from "../helpers/lock-temp-dir.js";

type Cause = "file" | "manifest" | "no-manifest";

const B = "test/b.test.ts";

const caseArb = fc.record({
  event: fc.oneof(
    fc.constant<"valid">("valid"),
    fc.constant<"empty">("empty"),
    fc.string({ maxLength: 40 }).map((text) => ({ malformed: text })),
  ),
  notice: fc.boolean(),
  blocked: fc.option(
    fc.record({
      cause: fc.constantFrom<Cause>("file", "manifest", "no-manifest"),
      delivered: fc.boolean(),
    }),
    { nil: undefined },
  ),
  logBroken: fc.boolean(),
  storeDamaged: fc.boolean(),
});

const NOTICE = [{ path: "test/a.test.ts", rejected: "d".repeat(64), quarantined: false }];

describe("Property 11: Stop never exits non-zero and blocks only for a pending notice or a due Blocked message", () => {
  it("8.3 every Stop exits 0, prints the block decision exactly when something is due, and appends one summary when it can", async () => {
    await fc.assert(
      fc.asyncProperty(caseArb, async (c) => {
        const root = makeLockedDecoy("lock-p11");
        try {
          if (c.notice) plantNotice(root, NOTICE);
          if (c.storeDamaged) dropStoreOf(root, "test/helpers/arbitraries.ts");
          let paths: string[] = [];
          if (c.blocked !== undefined) {
            const { cause, delivered } = c.blocked;
            if (cause === "file") {
              change(root, B, "changed b");
              dropStoreOf(root, B);
              paths = [B];
            } else {
              if (cause === "manifest") divergeCopy(root);
              else removeManifests(root);
              paths = ["trickortest.manifest.json"];
            }
            plantBlocked(root, cause, paths, delivered);
          }
          if (c.logBroken) mkdirSync(join(root, LOCK_DIR, "log.jsonl"), { recursive: true });
          const summariesBefore = c.logBroken ? 0 : countSummaries(root);

          const stdin =
            c.event === "valid"
              ? stopEvent(root)
              : c.event === "empty"
                ? new Uint8Array()
                : c.event.malformed;
          const run = await runMain(mainStop, root, stdin);

          expect(run.code).toBe(0);
          const due =
            c.blocked !== undefined && !c.blocked.delivered
              ? blockedMessage({ cause: c.blocked.cause, paths })
              : undefined;
          const notice = c.notice ? noticeText(NOTICE) : undefined;
          const reason = [notice, due].filter((p) => p !== undefined).join("\n");
          expect(run.stdout).toBe(reason === "" ? "" : `${stopBlockDecision(reason)}\n`);

          if (c.logBroken) {
            expect(run.stderr.split("\n")).toHaveLength(2);
            expect(run.stderr).toContain("log");
          } else {
            expect(run.stderr).toBe("");
            expect(countSummaries(root)).toBe(summariesBefore + 1);
          }
          if (reason !== "") {
            expect(existsSync(join(root, LOCK_DIR, "pending-notice.json"))).toBe(false);
          }
          if (c.blocked !== undefined) {
            const record = JSON.parse(readFileSync(join(root, LOCK_DIR, "blocked.json"), "utf8"));
            expect(record.stopDelivered).toBe(true);
          }
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});

const countSummaries = (root: string): number =>
  logOf(root).filter((line) => line.action === "summary").length;
