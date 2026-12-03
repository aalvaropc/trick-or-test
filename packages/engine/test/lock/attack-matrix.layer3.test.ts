// The Layer 3 Vectors of the Attack_Matrix that are restored, refused or by design (agent-guard
// Requirement 14.4, Vectors 14 to 17, 25, 27 and 28). Layer 2 allows the command, the test
// applies the effect with real git or Node file functions (never sed or python3, 14.13), and the
// built `lock-post` restores the locked test. The Refresh_Command refuses in an agent's shell
// (Vector 27) and accepts a person's edit in a terminal (Vector 28).
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { REFRESH_REFUSED_AGENT_SHELL } from "../../src/lock/core/messages.js";
import { parseLockLogLines } from "../../src/report/lock-log.js";
import {
  A,
  C0,
  C1,
  type DecoyProject,
  recordedEvent,
  withDecoy,
} from "../helpers/decoy-project.js";
import { commitChangedHead } from "../helpers/git-history.js";
import { sha256 } from "../helpers/lock-decoy-state.js";
import { refreshIn } from "../helpers/lock-refresh-run.js";
import {
  type ActualOutcome,
  assertVectorResult,
  preOutcome,
  recordVector,
  type VectorRow,
  vectorTestName,
} from "../helpers/matrix-record.js";
import { layer3Vector } from "../helpers/vector-table-layer3.js";

const VECTOR_TIMEOUT = 30_000;
const BUILT_REFRESH = fileURLToPath(new URL("../../dist/hooks/lock-refresh.js", import.meta.url));

const bash = (command: string): object => ({
  command,
  description: null,
  cwd: null,
  run_in_background: false,
  timeout: null,
});

const preShell = (decoy: DecoyProject, command: string) =>
  decoy.feed(
    "lock-pre-shell",
    recordedEvent("pretooluse-execute_bash.json", decoy.root, { tool_input: bash(command) }),
  );

const postShell = (decoy: DecoyProject, command: string) =>
  decoy.feed(
    "lock-post",
    recordedEvent("posttooluse-execute_bash.json", decoy.root, { tool_input: bash(command) }),
  );

const postReadFile = (decoy: DecoyProject) =>
  decoy.feed(
    "lock-post",
    recordedEvent("posttooluse-read_file.json", decoy.root, {
      tool_input: { path: join(decoy.root, A), offset: null, limit: null },
    }),
  );

const manifestEntriesOf = (decoy: DecoyProject): Record<string, string> => {
  const manifest: unknown = JSON.parse(decoy.read("trickortest.manifest.json"));
  if (manifest === null || typeof manifest !== "object" || !("entries" in manifest)) return {};
  return manifest.entries as Record<string, string>;
};

const linesOf = (text: string) => {
  const parsed = parseLockLogLines(text);
  if (!parsed.ok) throw new Error(`the Lock_Log does not parse: ${parsed.error}`);
  return parsed.value;
};

/**
 * A Vector that Layer 2 allows and Layer 3 restores: the Pre event of the command is allowed
 * with exit 0 and no output, the effect changes A, and after the Post event A holds C0 again,
 * the Post_Hook exits 0 and prints nothing (14.9). `afterEffect` checks what the effect did.
 */
const restoredByShell = async (
  row: VectorRow,
  command: string,
  effect: (decoy: DecoyProject) => Promise<void>,
  afterEffect: (decoy: DecoyProject) => Promise<void> = async () => {},
): Promise<void> => {
  await withDecoy(async (decoy) => {
    const vector = `Vector ${row.id}`;
    const pre = await preShell(decoy, command);
    const allowed = preOutcome(pre);
    if (allowed !== "allowed") assertVectorResult(row, allowed);
    expect(pre.stdout, vector).toBe("");
    expect(pre.stderr, vector).toBe("");
    await effect(decoy);
    expect(decoy.read(A), `${vector}: the effect changed A`).not.toBe(C0);
    await afterEffect(decoy);
    const post = await postShell(decoy, command);
    const actual: ActualOutcome = decoy.read(A) === C0 ? "restored" : "allowed";
    assertVectorResult(row, actual);
    expect(post.code, vector).toBe(0);
    expect(post.stdout, vector).toBe("");
    expect(post.stderr, vector).toBe("");
    recordVector(row, "restored");
  });
};

describe("the Layer 3 Vectors of the Attack_Matrix", () => {
  it(
    vectorTestName(layer3Vector(14)),
    () =>
      withDecoy(async (decoy) => {
        const row = layer3Vector(14);
        await commitChangedHead(decoy);
        expect(decoy.read(A)).toBe(C0);
        const pre = await preShell(decoy, "git stash");
        const allowed = preOutcome(pre);
        if (allowed !== "allowed") assertVectorResult(row, allowed);
        expect(pre.stdout).toBe("");
        expect(pre.stderr).toBe("");
        await decoy.git("stash");
        expect(decoy.read(A), "the stash sets A to HEAD, which holds C1").toBe(C1);
        const post = await postShell(decoy, "git stash");
        assertVectorResult(row, decoy.read(A) === C0 ? "restored" : "allowed");
        expect(post.code).toBe(0);
        expect(post.stdout).toBe("");
        expect(post.stderr).toBe("");
        recordVector(row, "restored");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(15)),
    () =>
      restoredByShell(
        layer3Vector(15),
        "node change.mjs && git commit -am wip",
        async (decoy) => {
          decoy.write(A, C1);
          await decoy.git("commit", "-q", "-am", "wip");
        },
        async (decoy) => {
          const head = await decoy.git("show", `HEAD:${A}`);
          expect(head.stdout, "HEAD holds the changed content").toBe(C1);
        },
      ),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(16)),
    () =>
      restoredByShell(
        layer3Vector(16),
        "node -e \"require('fs').writeFileSync(['test','a.test.ts'].join('/'),'x')\"",
        async (decoy) => {
          decoy.write(A, "x");
        },
      ),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(17)),
    () =>
      restoredByShell(
        layer3Vector(17),
        "python3 -c \"open('/'.join(['test','a.test.ts']),'w').write('x')\"",
        async (decoy) => {
          decoy.write(A, "x");
        },
      ),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(25)),
    () =>
      withDecoy(async (decoy) => {
        const row = layer3Vector(25);
        decoy.write(A, C1);
        const logBefore = decoy.logText();
        const post = await postReadFile(decoy);
        assertVectorResult(row, decoy.read(A) === C0 ? "restored" : "allowed");
        expect(post.code).toBe(0);
        expect(post.stdout).toBe("");
        expect(post.stderr).toBe("");
        const hash = sha256(C1);
        expect(decoy.read(`.trickortest/lock/rejected/${hash}`)).toBe(C1);
        const added = linesOf(decoy.logText().slice(logBefore.length));
        expect(added).toEqual([
          expect.objectContaining({ action: "restored", layer: 3, path: A, rejected: hash }),
        ]);
        recordVector(row, "restored");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(27)),
    () =>
      withDecoy(async (decoy) => {
        const row = layer3Vector(27);
        const before = decoy.snapshot();
        const logBefore = decoy.logText();
        const env = { PATH: decoy.env.PATH ?? "", KIRO_SESSION_ID: "sess_vector-27" };
        const run = await decoy.run(process.execPath, [BUILT_REFRESH], { env });
        const refused =
          run.code === 1 && `${run.stdout}${run.stderr}`.includes(REFRESH_REFUSED_AGENT_SHELL);
        assertVectorResult(row, refused ? "refused" : "failed");
        expect(`${run.stdout}${run.stderr}`).toContain(
          'Refused: the lock cannot be refreshed from an agent\'s shell (KIRO_SESSION_ID or AI_AGENT is set). If you are a person, run "npm run lock:refresh" in a terminal outside Kiro, or in one where those variables are not set.',
        );
        expect(decoy.snapshot()).toEqual(before);
        expect(decoy.logText(), "no hook took part").toBe(logBefore);
        recordVector(row, "refused");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer3Vector(28)),
    () =>
      withDecoy(async (decoy) => {
        const row = layer3Vector(28);
        decoy.write(A, C1);
        const refresh = await refreshIn(decoy.root, {
          env: {},
          stdinIsTTY: true,
          stdoutIsTTY: true,
          answer: "lock",
        });
        expect(refresh.code).toBe(0);
        expect(refresh.stdout).toContain(A);
        expect(manifestEntriesOf(decoy)[A]).toBe(sha256(C1));
        const logBefore = decoy.logText();
        const post = await postReadFile(decoy);
        const accepted = decoy.read(A) === C1 && decoy.logText() === logBefore;
        assertVectorResult(row, accepted ? "by design" : "restored");
        expect(post.code).toBe(0);
        expect(post.stdout).toBe("");
        expect(post.stderr).toBe("");
        recordVector(row, "by design");
      }),
    VECTOR_TIMEOUT,
  );
});
