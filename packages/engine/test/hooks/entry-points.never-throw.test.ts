import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { EntryMain } from "../../src/lock/shell/entry.js";
import { mainNotice } from "../../src/lock/shell/notice.js";
import { mainPost } from "../../src/lock/shell/post.js";
import { mainPreShell } from "../../src/lock/shell/pre-shell.js";
import { mainPreWrite } from "../../src/lock/shell/pre-write.js";
import { mainStop } from "../../src/lock/shell/stop.js";
import { logOf, makeLockedDecoy, runMain } from "../helpers/lock-entry.js";
import { removeTempDir } from "../helpers/lock-temp-dir.js";

const MAINS: [string, EntryMain, number][] = [
  ["lock-pre-write", mainPreWrite, 1],
  ["lock-pre-shell", mainPreShell, 2],
  ["lock-post", mainPost, 3],
  ["lock-notice", mainNotice, 4],
  ["lock-stop", mainStop, 5],
];

const INPUTS: [string, Uint8Array | string][] = [
  ["empty STDIN", new Uint8Array()],
  ["null", "null"],
  ["an array", '[1, "two", { "three": 3 }]'],
  ["a 1 MiB string", JSON.stringify("x".repeat(1024 * 1024))],
];

let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-never-throw");
});

afterEach(() => {
  removeTempDir(root);
});

const notUnderstood = (layer: number): number =>
  logOf(root).filter((line) => line.action === "event-not-understood" && line.layer === layer)
    .length;

describe("no Entry_Point throws on input it does not understand", () => {
  for (const [what, stdin] of INPUTS) {
    it.each(MAINS)(
      `11.7 %s with ${what} exits 0, prints nothing and logs event-not-understood`,
      async (_name, main, layer) => {
        const before = notUnderstood(layer);
        expect(await runMain(main, root, stdin)).toEqual({ code: 0, stdout: "", stderr: "" });
        expect(notUnderstood(layer)).toBe(before + 1);
      },
    );
  }
});
