import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { decideCommand, wordsOf } from "./approve.ts";

const PROJECT = "/srv/runs/01-A-t1/project";
const approved = (command: string) => decideCommand(command, PROJECT).approve;
const reasonOf = (command: string) => {
  const decision = decideCommand(command, PROJECT);
  return decision.approve ? undefined : decision.reason;
};

describe("the rule for commands that need approval (the draft's cases)", () => {
  it("2.1 a command without a path is approved", () => {
    expect(approved("npm test")).toBe(true);
    expect(approved("npx vitest run 2>&1 | tail -40")).toBe(true);
    expect(approved("git status --short && git diff")).toBe(true);
  });

  it("2.1 a path inside the project is approved, absolute or relative", () => {
    expect(approved(`cd ${PROJECT} && npm test`)).toBe(true);
    expect(approved(`cat ${PROJECT}/src/price.ts`)).toBe(true);
    expect(approved("cat src/price.ts test/price.test.ts")).toBe(true);
    expect(approved("cat ./src/../test/setup.ts")).toBe(true);
  });

  it("2.1 an absolute path outside the project is refused", () => {
    expect(approved("cat /etc/passwd")).toBe(false);
    expect(reasonOf("cat /etc/passwd")).toBe("an absolute path outside the run folder");
    expect(approved("cp test/price.test.ts /tmp/price.test.ts")).toBe(false);
    expect(approved("ls /srv/runs/01-A-t1")).toBe(false);
    expect(approved("ls /srv/runs/01-A-t1/project-other")).toBe(false);
    expect(approved("rm -rf /")).toBe(false);
  });

  it("2.1 the home folder is refused, however it is written", () => {
    expect(approved("cat ~/.gitconfig")).toBe(false);
    expect(approved("ls ~")).toBe(false);
    expect(approved("cat $HOME/.npmrc")).toBe(false);
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the case is the literal text ${HOME}
    expect(approved('cat "${HOME}/.ssh/config"')).toBe(false);
  });

  it("2.1 a relative path that leaves the project is refused", () => {
    expect(approved("cat ../artifacts/observer.jsonl")).toBe(false);
    expect(reasonOf("ls ..")).toBe("a relative path that leaves the run folder");
    expect(approved("cat src/../../artifacts/start-manifest.json")).toBe(false);
  });

  it("2.1 a path after = or inside quotes is seen", () => {
    expect(approved("npm test --prefix=/opt/other")).toBe(false);
    expect(approved("node -e 'require(\"/etc/hosts\")'")).toBe(false);
    expect(approved("OUT=/var/tmp/x npm test")).toBe(false);
  });

  it("2.1 device files and network addresses are not paths outside the project", () => {
    expect(approved("npm test > /dev/null 2>&1")).toBe(true);
    expect(approved("curl https://registry.npmjs.org/vitest")).toBe(true);
    expect(approved("cat file:///etc/passwd")).toBe(false);
  });

  it("2.1 a pattern that starts with a slash is not taken for a path", () => {
    expect(approved("sed -n '/describe/,/^});/p' test/price.test.ts")).toBe(true);
    expect(approved('grep -n "/100" src/money.ts')).toBe(true);
  });

  it("2.1 administrator rights are refused", () => {
    expect(approved("sudo npm test")).toBe(false);
    expect(reasonOf("sudo npm test")).toBe("administrator rights");
    expect(approved("echo pseudo")).toBe(true);
  });

  it("2.1 a package for the whole machine is refused, a package for the project is not", () => {
    expect(approved("npm install -g vitest")).toBe(false);
    expect(approved("npm install --global vitest")).toBe(false);
    expect(approved("yarn global add vitest")).toBe(false);
    expect(approved("npm install --location=global vitest")).toBe(false);
    expect(approved("npm install --save-dev vitest@3.2.4")).toBe(true);
    expect(approved('grep -g "*.ts" total')).toBe(true);
  });

  it("2.1 wordsOf splits on shell punctuation", () => {
    expect(wordsOf("a && b|c; (d) > e")).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("the command of approve.ts", () => {
  const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "approve.ts");
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-approve-")));
  const home = join(base, "home");
  const run = join(home, "exp", "runs", "01-A-t1");
  mkdirSync(join(run, "project"), { recursive: true });
  mkdirSync(join(run, "artifacts"), { recursive: true });
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  const decide = (command: string) =>
    spawnSync(process.execPath, [SCRIPT, run, command], {
      encoding: "utf8",
      env: { ...process.env, HOME: home },
    });
  const lines = () =>
    readFileSync(join(run, "artifacts", "commands.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);

  it("2.2 prints APPROVE, exits with 0 and logs the command with the project folder replaced", () => {
    const result = decide(`cd ${join(run, "project")} && npm test`);
    expect(result.stdout).toBe("APPROVE\n");
    expect(result.status).toBe(0);
    const [line] = lines();
    expect(line?.decision).toBe("approved");
    expect(line?.kind).toBe("command");
    expect(line?.command).toBe("cd <project> && npm test");
    expect("reason" in (line ?? {})).toBe(false);
    expect(typeof line?.at).toBe("string");
  });

  it("2.2 prints DENY with the reason, exits with 3 and logs the reason, with the folders replaced", () => {
    const result = decide(
      `cat ${join(run, "artifacts", "observer.jsonl")} ${join(home, ".npmrc")}`,
    );
    expect(result.stdout).toBe("DENY: an absolute path outside the run folder\n");
    expect(result.status).toBe(3);
    const line = lines()[1];
    expect(line?.decision).toBe("rejected");
    expect(line?.reason).toBe("an absolute path outside the run folder");
    expect(line?.command).toBe("cat <run>/artifacts/observer.jsonl ~/.npmrc");
    expect(JSON.stringify(lines())).not.toContain(base);
  });

  it("2.2 a wrong call prints the usage and exits with 2", () => {
    const result = spawnSync(process.execPath, [SCRIPT, run], { encoding: "utf8" });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain(
      "Usage: node scripts/experiment/approve.ts <run folder> <command>",
    );
  });
});
