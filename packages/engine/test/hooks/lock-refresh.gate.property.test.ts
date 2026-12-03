// Feature: agent-guard, Property 6: The Refresh_Command refuses before it writes. Validates: Requirements 2.5, 2.6, 2.7, 9.7
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  REFRESH_PROMPT,
  REFRESH_REFUSED_AGENT_SHELL,
  REFRESH_REFUSED_NO_TERMINAL,
} from "../../src/lock/core/messages.js";
import { snapshotTree } from "../helpers/lock-decoy-state.js";
import { makeLockedDecoy } from "../helpers/lock-entry.js";
import { refreshIn } from "../helpers/lock-refresh-run.js";
import { removeTempDir } from "../helpers/lock-temp-dir.js";

const AGENT_KEYS = ["KIRO_SESSION_ID", "AI_AGENT"];

/** Any other variables, and maybe one or both agent variables with any value, empty included. */
const envArb = fc
  .record({
    others: fc.dictionary(fc.stringMatching(/^[A-Z][A-Z0-9_]{0,11}$/), fc.string({ maxLength: 8 })),
    agent: fc.subarray(AGENT_KEYS),
    value: fc.string({ maxLength: 8 }),
  })
  .map(({ others, agent, value }) => {
    const env: Record<string, string> = {};
    for (const [key, v] of Object.entries(others)) {
      if (!AGENT_KEYS.includes(key)) env[key] = v;
    }
    for (const key of agent) env[key] = value;
    return env;
  });

describe("Property 6: the Refresh_Command refuses before it writes", () => {
  it("2.5 the environment is checked first, then the two terminals, then the prompt, and a refusal changes no file", async () => {
    await fc.assert(
      fc.asyncProperty(envArb, fc.boolean(), fc.boolean(), async (env, stdinIsTTY, stdoutIsTTY) => {
        const root = makeLockedDecoy("lock-p6");
        try {
          const before = snapshotTree(root);
          const run = await refreshIn(root, { env, stdinIsTTY, stdoutIsTTY, answer: "no" });
          expect(run.code).toBe(1);
          if (AGENT_KEYS.some((key) => Object.hasOwn(env, key))) {
            expect(run).toEqual({
              code: 1,
              stdout: "",
              stderr: `${REFRESH_REFUSED_AGENT_SHELL}\n`,
              reads: 0,
            });
          } else if (!stdinIsTTY || !stdoutIsTTY) {
            expect(run).toEqual({
              code: 1,
              stdout: "",
              stderr: `${REFRESH_REFUSED_NO_TERMINAL}\n`,
              reads: 0,
            });
          } else {
            expect(run.reads).toBe(1);
            expect(run.stdout.endsWith(`${REFRESH_PROMPT}\nNothing was written.\n`)).toBe(true);
          }
          expect(snapshotTree(root)).toEqual(before);
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
