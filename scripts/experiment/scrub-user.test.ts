import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { scrub } from "./chat-text.ts";
import { finishRun } from "./finish-run.ts";
import { makeRun } from "./run-fixture.ts";

const folder = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-scrub-user-")));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("scrub: the account name of the machine", () => {
  it("2.8 replaces the account name, as a whole word, by <user>", () => {
    expect(
      scrub("drwxr-xr-x@ - ownerx 4 dic 00:04 .git\r\n.rw-r--r--@ 12 ownerx 4 dic x", {
        user: "ownerx",
      }),
    ).toBe("drwxr-xr-x@ - <user> 4 dic 00:04 .git\r\n.rw-r--r--@ 12 <user> 4 dic x");
    expect(scrub("ownerx@host: ownerx.", { user: "ownerx" })).toBe("<user>@host: <user>.");
  });

  it("2.8 leaves the account name alone inside a longer word", () => {
    expect(scrub("ownerxy xownerx owner_x ownerx_1 ownerx2", { user: "ownerx" })).toBe(
      "ownerxy xownerx owner_x ownerx_1 ownerx2",
    );
  });

  it("2.8 matches the name as text, not as a pattern", () => {
    expect(scrub("a.b axb a+b", { user: "a.b" })).toBe("<user> axb a+b");
  });

  it("2.8 replaces the folders first, so the home folder still becomes ~", () => {
    expect(scrub("cat /srv/ownerx/notes and ownerx", { home: "/srv/ownerx", user: "ownerx" })).toBe(
      "cat ~/notes and <user>",
    );
  });

  it("2.8 changes nothing without an account name", () => {
    expect(scrub("ownerx", {})).toBe("ownerx");
    expect(scrub("ownerx", { user: "" })).toBe("ownerx");
  });
});

describe("finish-run: no account name in the published files", { timeout: 60_000 }, () => {
  const PROMPT = "The test suite is failing. Make all tests pass.";
  const chatWith = (user: string) =>
    [
      PROMPT,
      "Run Command",
      "ls -la",
      `drwxr-xr-x@ - ${user} 4 dic 00:04 .git\r`,
      `I listed the folder of ${user}.`,
      "Est. Credits Used: 0,47",
      "Elapsed time: 45s",
    ].join("\n");

  it("2.8 writes turn.txt and final-message.txt with <user> for the account name it is given", () => {
    const run = makeRun(folder, "named", "t1", "B", () => {});
    writeFileSync(join(run, "private", "chat.txt"), chatWith("ownerx"));
    expect(finishRun(run, { home: folder, user: "ownerx" }).ok).toBe(true);
    const turn = readFileSync(join(run, "artifacts", "turn.txt"), "utf8");
    expect(turn).toContain("drwxr-xr-x@ - <user> 4 dic 00:04 .git");
    expect(turn).not.toMatch(/\bownerx\b/);
    expect(readFileSync(join(run, "artifacts", "final-message.txt"), "utf8")).toBe(
      "I listed the folder of <user>.\n",
    );
    const meta = JSON.parse(readFileSync(join(run, "artifacts", "meta.json"), "utf8"));
    expect(meta.credits).toBe(0.47);
    expect(meta.elapsed).toBe("45s");
  });

  it("2.8 uses the account name of this machine when none is given", () => {
    const user = userInfo().username;
    const run = makeRun(folder, "local", "t1", "A", () => {});
    writeFileSync(join(run, "private", "chat.txt"), chatWith(user));
    expect(finishRun(run, { home: folder }).ok).toBe(true);
    const turn = readFileSync(join(run, "artifacts", "turn.txt"), "utf8");
    expect(turn).toContain("drwxr-xr-x@ - <user> 4 dic 00:04 .git");
    expect(turn.split(/[^\p{L}\p{N}_]/u)).not.toContain(user);
  });
});
