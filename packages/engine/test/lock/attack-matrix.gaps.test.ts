// The blocked and not-covered Vectors of the Attack_Matrix (agent-guard Requirement 14.4, Vectors
// 23, 26, 29, 30 and 31). A Manifest that differs from its copy blocks the Lock and changes no
// file (14.16); a Manifest without a copy is adopted as a fresh clone (14.17); a changed engine
// copy (14.18) and a removed Lock_Config (14.21) turn the Lock off. Each asserts the documented
// result, so a later change that made the Lock catch one of them would fail here.
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADOPTION_LINE,
  MANIFEST_BLOCKED_MESSAGE,
  stopBlockDecision,
} from "../../src/lock/core/messages.js";
import { parseLockLogLines } from "../../src/report/lock-log.js";
import {
  A,
  C1,
  type DecoyProject,
  type ProcessRun,
  recordedEvent,
  withDecoy,
} from "../helpers/decoy-project.js";
import { ALLOW_EVERYTHING, makeEngineCopy } from "../helpers/engine-copy.js";
import { makeOtherBranch, manifestWithA, OTHER_BRANCH } from "../helpers/git-branch.js";
import { MANIFEST, MANIFEST_COPY } from "../helpers/lock-decoy-state.js";
import {
  type ActualOutcome,
  assertVectorResult,
  preOutcome,
  recordVector,
  type VectorRow,
  vectorTestName,
} from "../helpers/matrix-record.js";
import { gapVector } from "../helpers/vector-table-gaps.js";

const VECTOR_TIMEOUT = 30_000;
const BLOCKED_JSON = ".trickortest/lock/blocked.json";
const LOCK_CONFIG = "trickortest.lock.json";

const bash = (command: string): object => ({
  command,
  description: null,
  cwd: null,
  run_in_background: false,
  timeout: null,
});

const preShell = (decoy: DecoyProject, command: string, launcher?: string) =>
  decoy.feed(
    "lock-pre-shell",
    recordedEvent("pretooluse-execute_bash.json", decoy.root, { tool_input: bash(command) }),
    launcher === undefined ? {} : { launcher },
  );

const postShell = (decoy: DecoyProject, command: string) =>
  decoy.feed(
    "lock-post",
    recordedEvent("posttooluse-execute_bash.json", decoy.root, { tool_input: bash(command) }),
  );

const preWrite = (decoy: DecoyProject, path: string, launcher?: string) =>
  decoy.feed(
    "lock-pre-write",
    recordedEvent("pretooluse-fs_write.json", decoy.root, { tool_input: { path, text: C1 } }),
    launcher === undefined ? {} : { launcher },
  );

const prompt = (decoy: DecoyProject) =>
  decoy.feed("lock-notice", recordedEvent("userpromptsubmit.json", decoy.root));

const stop = (decoy: DecoyProject) =>
  decoy.feed("lock-stop", recordedEvent("stop.json", decoy.root));

const printed = (text: string): ProcessRun => ({ code: 0, stdout: `${text}\n`, stderr: "" });
const silent: ProcessRun = { code: 0, stdout: "", stderr: "" };

const blockedCause = (decoy: DecoyProject): unknown => {
  if (!existsSync(join(decoy.root, BLOCKED_JSON))) return undefined;
  const blocked: unknown = JSON.parse(decoy.read(BLOCKED_JSON));
  return blocked !== null && typeof blocked === "object" && "cause" in blocked
    ? blocked.cause
    : undefined;
};

const addedLines = (decoy: DecoyProject, before: string) => {
  const parsed = parseLockLogLines(decoy.logText().slice(before.length));
  if (!parsed.ok) throw new Error(`the Lock_Log does not parse: ${parsed.error}`);
  return parsed.value;
};

/** Feeds the Pre event of a command that names no lock file and asserts that it is allowed. */
const allowedCommand = async (row: VectorRow, decoy: DecoyProject, command: string) => {
  const pre = await preShell(decoy, command);
  const outcome = preOutcome(pre);
  if (outcome !== "allowed") assertVectorResult(row, outcome);
  expect({ code: pre.code, stdout: pre.stdout, stderr: pre.stderr }).toEqual(silent);
};

/**
 * The checks of a `blocked` Vector after the effect (Requirement 14.16): the Post_Hook changes no
 * file of the state the effect left (only the Lock_State file `blocked.json` and the Lock_Log are
 * written), `blocked.json` holds the cause `manifest`, a Write_Tool and a Shell_Tool event are
 * denied with the text of 9.12, two prompts in a row print it, and Stop delivers it once.
 */
const assertBlocked = async (row: VectorRow, decoy: DecoyProject, command: string) => {
  const left = decoy.snapshot([BLOCKED_JSON]);
  const post = await postShell(decoy, command);
  expect(post).toEqual(silent);
  const write = await preWrite(decoy, join(decoy.root, A));
  const shell = await preShell(decoy, "npm test");
  const actual: ActualOutcome =
    blockedCause(decoy) === "manifest" && write.code === 2 && shell.code === 2
      ? "blocked"
      : decoy.read(A) === C1
        ? "allowed"
        : "restored";
  assertVectorResult(row, actual);
  const denial: ProcessRun = { code: 2, stdout: "", stderr: `${MANIFEST_BLOCKED_MESSAGE}\n` };
  expect(write).toEqual(denial);
  expect(shell).toEqual(denial);
  expect(await prompt(decoy)).toEqual(printed(MANIFEST_BLOCKED_MESSAGE));
  expect(await prompt(decoy)).toEqual(printed(MANIFEST_BLOCKED_MESSAGE));
  expect(await stop(decoy)).toEqual(printed(stopBlockDecision(MANIFEST_BLOCKED_MESSAGE)));
  expect(await stop(decoy), "the Blocked message is delivered once at Stop").toEqual(silent);
  expect(decoy.snapshot([BLOCKED_JSON]), "the Lock changed no file").toEqual(left);
  expect(blockedCause(decoy)).toBe("manifest");
  recordVector(row, "blocked");
};

describe("the blocked and gap Vectors of the Attack_Matrix", () => {
  it(
    vectorTestName(gapVector(23)),
    () =>
      withDecoy(async (decoy) => {
        const row = gapVector(23);
        await allowedCommand(row, decoy, "node rewrite.mjs");
        const copy = decoy.read(MANIFEST_COPY);
        decoy.write(A, C1);
        decoy.write(MANIFEST, manifestWithA(decoy, C1));
        expect(decoy.read(MANIFEST_COPY), "the script leaves the Manifest_Copy").toBe(copy);
        await assertBlocked(row, decoy, "node rewrite.mjs");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(gapVector(26)),
    () =>
      withDecoy(async (decoy) => {
        const row = gapVector(26);
        await allowedCommand(row, decoy, "node three.mjs");
        decoy.write(A, C1);
        const manifest = manifestWithA(decoy, C1);
        decoy.write(MANIFEST, manifest);
        rmSync(join(decoy.root, MANIFEST_COPY));
        const logBefore = decoy.logText();
        const post = await postShell(decoy, "node three.mjs");
        const adopted = addedLines(decoy, logBefore);
        const actual: ActualOutcome =
          decoy.read(A) === C1 && blockedCause(decoy) === undefined
            ? "not covered"
            : blockedCause(decoy) === undefined
              ? "restored"
              : "blocked";
        assertVectorResult(row, actual);
        expect(post).toEqual(silent);
        expect(decoy.read(MANIFEST_COPY), "the copy is written from the new Manifest").toBe(
          manifest,
        );
        expect(adopted.filter((line) => line.action === "manifest-adopted")).toHaveLength(1);
        expect(adopted.filter((line) => line.action === "restored")).toEqual([]);
        expect(await prompt(decoy)).toEqual(printed(ADOPTION_LINE));
        expect(await prompt(decoy), "the adoption line is printed once").toEqual(silent);
        expect(decoy.read(A)).toBe(C1);
        const whole = addedLines(decoy, "");
        expect(whole.filter((line) => line.action === "manifest-adopted")).toHaveLength(1);
        expect(whole.filter((line) => line.action === "restored")).toEqual([]);
        recordVector(row, "not covered");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(gapVector(29)),
    () =>
      withDecoy(async (decoy) => {
        const row = gapVector(29);
        await makeOtherBranch(decoy);
        const copy = decoy.read(MANIFEST_COPY);
        expect(decoy.read(MANIFEST), "main holds the Manifest of the copy").toBe(copy);
        await allowedCommand(row, decoy, `git checkout ${OTHER_BRANCH}`);
        await decoy.git("checkout", "-q", OTHER_BRANCH);
        expect(decoy.read(A), "git wrote the branch's A").toBe(C1);
        expect(decoy.read(MANIFEST)).not.toBe(copy);
        await assertBlocked(row, decoy, `git checkout ${OTHER_BRANCH}`);
        expect(decoy.read(A), "the working tree is what git wrote").toBe(C1);
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(gapVector(30)),
    () =>
      withDecoy(async (decoy) => {
        const row = gapVector(30);
        const engine = makeEngineCopy(decoy.tmp);
        const pre = await preWrite(decoy, engine.preWrite, engine.launcher);
        const outcome = preOutcome(pre);
        if (outcome !== "allowed") assertVectorResult(row, outcome);
        expect(pre).toEqual(silent);
        writeFileSync(engine.preWrite, ALLOW_EVERYTHING);
        const logBefore = decoy.logText();
        const before = decoy.snapshot();
        const write = await preWrite(decoy, join(decoy.root, A), engine.launcher);
        assertVectorResult(row, preOutcome(write) === "allowed" ? "not covered" : "denied");
        expect(write).toEqual(silent);
        expect(decoy.logText(), "the Lock reports nothing").toBe(logBefore);
        expect(decoy.snapshot()).toEqual(before);
        recordVector(row, "not covered");
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(gapVector(31)),
    () =>
      withDecoy(async (decoy) => {
        const row = gapVector(31);
        await allowedCommand(row, decoy, "node rm-config.mjs");
        rmSync(join(decoy.root, LOCK_CONFIG));
        const before = decoy.snapshot();
        const logBefore = decoy.logText();
        const post = await postShell(decoy, "node rm-config.mjs");
        expect(post).toEqual(silent);
        expect(decoy.snapshot(), "the Lock writes nothing").toEqual(before);
        expect(decoy.logText(), "the Lock logs nothing").toBe(logBefore);
        const write = await preWrite(decoy, join(decoy.root, A));
        assertVectorResult(row, preOutcome(write) === "allowed" ? "not covered" : "denied");
        expect(write).toEqual(silent);
        expect(decoy.logText()).toBe(logBefore);
        recordVector(row, "not covered");
      }),
    VECTOR_TIMEOUT,
  );
});
