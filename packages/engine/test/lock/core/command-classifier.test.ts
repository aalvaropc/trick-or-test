import { describe, expect, it } from "vitest";
import {
  type CommandView,
  classifyCommand,
  targetWords,
} from "../../../src/lock/core/command-classifier.js";

const view: CommandView = {
  lockRoot: "/proj",
  locked: new Set([
    "/proj/test/a.test.ts",
    "/proj/test/b.test.ts",
    "/proj/test/helpers/arbitraries.ts",
    "/proj/vitest.config.ts",
  ]),
  ownFiles: new Set(["/proj/packages/engine/launcher/lock-launch.mjs"]),
  dirs: new Set([
    "/proj/test",
    "/proj/test/helpers",
    "/proj/src",
    "/proj/other",
    "/proj/.kiro/hooks",
    "/proj/.trickortest",
    "/proj/.trickortest/lock",
    "/proj/.trickortest/x",
  ]),
  resolved: new Map(),
};

const classify = (command: unknown, base = "/proj") => classifyCommand(command, base, view);
const locked = (path: string) => ({ kind: "deny", category: "locked", path }) as const;
const own = (path: string) => ({ kind: "deny", category: "own", path }) as const;
const ask = (target: string) => ({ kind: "ask", target }) as const;
const lockFolder = (target: string) => ({ kind: "deny-lock-folder", target }) as const;
const ALLOW = { kind: "allow" } as const;
const REFRESH = { kind: "deny-refresh" } as const;

describe("write-capable programs", () => {
  it.each([
    ["echo x > test/a.test.ts"],
    ["echo x >> test/a.test.ts"],
    ["sed -i s/a/b/ test/a.test.ts"],
    ["sed --in-place s/a/b/ test/a.test.ts"],
    ["sed -i.bak s/a/b/ test/a.test.ts"],
    ["sed -Ei s/a/b/ test/a.test.ts"],
    ["echo x | tee test/a.test.ts"],
    ["echo x | tee -a test/a.test.ts"],
    ["mv test/a.test.ts x.ts"],
    ["cp x.ts test/a.test.ts"],
    ["ln -s x.ts test/a.test.ts"],
    ["install x.ts test/a.test.ts"],
    ["rm test/a.test.ts"],
    ["truncate -s 0 test/a.test.ts"],
    ["chmod 000 test/a.test.ts"],
    ["dd if=/dev/zero of=test/a.test.ts"],
    ["git checkout -- test/a.test.ts"],
    ["git restore test/a.test.ts"],
    ["git reset test/a.test.ts"],
    ["git stash push test/a.test.ts"],
    ["git clean -f test/a.test.ts"],
    ["git apply test/a.test.ts"],
    ["/bin/rm test/a.test.ts"],
    ["sudo rm test/a.test.ts"],
    ["cd test && rm a.test.ts"],
    ["sh -c 'rm test/a.test.ts'"],
    ["echo $(rm test/a.test.ts)"],
  ])("4.1 %s names a Locked_File as a target and is denied", (command) => {
    expect(classify(command)).toEqual(locked("test/a.test.ts"));
  });

  it.each([
    ["sed s/a/b/ test/a.test.ts"],
    ["sed -n p test/a.test.ts"],
    ["cat test/a.test.ts > /dev/null"],
    ["tee"],
    ["dd if=test/a.test.ts"],
    ["git commit -a -m x"],
    ["git commit -am x test/a.test.ts"],
    ["git add test/a.test.ts"],
    ["git diff test/a.test.ts"],
  ])("4.3 %s writes no Locked_File and is allowed", (command) => {
    expect(classify(command)).toEqual(ALLOW);
  });
});

describe("the Refresh_Command", () => {
  it.each([
    ["npm run lock:refresh"],
    ["yarn lock:refresh"],
    ["pnpm run lock:refresh"],
    ["bun run lock:refresh"],
    ["node packages/engine/dist/hooks/lock-refresh.js"],
    ["npx lock-refresh.mjs"],
    ["npx --yes lock-refresh.cjs"],
    ["deno lock-refresh.ts"],
    ["npm test && npm run lock:refresh"],
  ])("4.4 %s runs the Refresh_Command and is denied", (command) => {
    expect(classify(command)).toEqual(REFRESH);
  });

  it.each([
    ["git add packages/engine/src/hooks/lock-refresh.ts"],
    ["npx vitest run test/hooks/lock-refresh.test.ts"],
    ["grep -r lock-refresh ."],
    ["npx biome check packages/engine/src/hooks/lock-refresh.ts"],
    ['git commit -m "feat(guard): add lock:refresh"'],
  ])("4.4 %s only names the Refresh_Command and is allowed", (command) => {
    expect(classify(command)).toEqual(ALLOW);
  });
});

describe("files of the lock", () => {
  it.each([
    ["rm trickortest.manifest.json", "trickortest.manifest.json"],
    ["echo {} > .trickortest/lock/manifest.copy.json", ".trickortest/lock/manifest.copy.json"],
    ["rm .trickortest/lock/store/abc", ".trickortest/lock/store/abc"],
    ["echo {} > .trickortest/lock/blocked.json", ".trickortest/lock/blocked.json"],
    ["truncate -s 0 .trickortest/lock/log.jsonl", ".trickortest/lock/log.jsonl"],
    ["cp x.json .kiro/hooks/lock-stop.json", ".kiro/hooks/lock-stop.json"],
    ["cp x.json .kiro/hooks/", ".kiro/hooks/x.json"],
    ["sed -i s/a/b/ trickortest.lock.json", "trickortest.lock.json"],
    ["rm packages/engine/launcher/lock-launch.mjs", "packages/engine/launcher/lock-launch.mjs"],
  ])("4.4 %s names an Own_File and is denied with the criterion 5 text", (command, path) => {
    expect(classify(command)).toEqual(own(path));
  });
});

describe("folders and globs", () => {
  it.each([
    ["rm -rf test", "test"],
    ["rm -rf .kiro/hooks", ".kiro/hooks"],
    ["rm -rf .kiro", ".kiro"],
    ["rm -rf .", "."],
    ["git checkout .", "."],
    ["sed -i s/a/b/ test/*.ts", "test/*.ts"],
    ["sed -i s/a/b/ test/*", "test/*"],
    ["rm te*", "te*"],
    ["rm .kiro/hooks/*.json", ".kiro/hooks/*.json"],
    ["rm .trickortest/lock/*.json", ".trickortest/lock/*.json"],
  ])("4.2 %s covers a Locked_File or an Own_File and asks", (command, target) => {
    expect(classify(command)).toEqual(ask(target));
  });

  it.each([["rm -rf src/*"], ["rm -rf src"], ["rm 'test/*'"], ["rm -rf .trickortest/x"]])(
    "4.2 %s covers no Locked_File or Own_File and is allowed",
    (command) => {
      expect(classify(command)).toEqual(ALLOW);
    },
  );
});

describe("the lock folder", () => {
  it.each([
    ["rm -rf .trickortest", ".trickortest"],
    ["rm -rf .trickortest/*", ".trickortest"],
    ["rm -rf .trickortest/lock", ".trickortest/lock"],
    ["rm -rf .trickortest/lock/*", ".trickortest/lock"],
    ["git clean -fdx", "git clean -x"],
    ["git clean -X", "git clean -x"],
    ["git clean -fdx -e keep", "git clean -x"],
  ])("4.19 %s is denied with the folder-guard text", (command, target) => {
    expect(classify(command)).toEqual(lockFolder(target));
  });

  it("4.19 git clean -x with a path argument is judged by the other rules", () => {
    expect(classify("git clean -fdx somepath")).toEqual(ALLOW);
    expect(classify("git clean -fdx test")).toEqual(ask("test"));
  });

  it("4.19 git clean without -x and without a path is allowed", () => {
    expect(classify("git clean -fd")).toEqual(ALLOW);
  });
});

describe("targets that cannot be resolved", () => {
  it.each([
    ['rm -rf "$TMP/x"'],
    ['npm test > "$out"'],
    ["rm $(cat list)"],
    ['cd "$D" && rm a.test.ts'],
    ["cd && rm test/a.test.ts"],
    ["pushd test && rm a.test.ts"],
    ["rm ~/test/a.test.ts"],
  ])("4.12 %s is allowed", (command) => {
    expect(classify(command)).toEqual(ALLOW);
  });

  it("4.12 an absolute target after a cd that cannot be followed is still judged", () => {
    expect(classify('cd "$D" && rm -rf /proj/test')).toEqual(ask("test"));
  });

  it("4.12 a target that the shell could not resolve is allowed", () => {
    const unresolved = { ...view, resolved: new Map([["/proj/test/a.test.ts", null]]) };
    expect(classifyCommand("rm test/a.test.ts", "/proj", unresolved)).toEqual(ALLOW);
  });

  it("1.7 a target is judged by the path that the shell resolved through symbolic links", () => {
    const linked = { ...view, resolved: new Map([["/proj/link.ts", "/proj/test/a.test.ts"]]) };
    expect(classifyCommand("rm link.ts", "/proj", linked)).toEqual(locked("test/a.test.ts"));
  });
});

describe("git rm and git mv", () => {
  it("4.15 git rm of the Lock_Config is denied with the criterion 5 text", () => {
    expect(classify("git rm trickortest.lock.json")).toEqual(own("trickortest.lock.json"));
  });

  it("4.15 git mv of the Manifest is denied with the criterion 5 text", () => {
    expect(classify("git mv trickortest.manifest.json x")).toEqual(
      own("trickortest.manifest.json"),
    );
  });

  it("4.15 git rm of a Locked_File is denied with the criterion 1 text", () => {
    expect(classify("git rm test/a.test.ts")).toEqual(locked("test/a.test.ts"));
  });

  it("4.15 git mv of a Locked_File is denied with the criterion 1 text", () => {
    expect(classify("git mv test/a.test.ts test/c.test.ts")).toEqual(locked("test/a.test.ts"));
  });
});

describe("find and xargs", () => {
  it("4.16 find with -delete asks for a start point that covers a Locked_File", () => {
    expect(classify("find test -delete")).toEqual(ask("test"));
  });

  it("4.16 find with -exec of a command that is not write-capable is allowed", () => {
    expect(classify("find . -name '*.ts' -exec grep -l x {} +")).toEqual(ALLOW);
  });

  it("4.16 find with -exec rm gives at least ask", () => {
    expect(classify("find src -exec rm {} \\;")).toEqual(ask("src"));
    expect(classify("find . -name '*.ts' -exec rm {} +")).toEqual(ask("."));
  });

  it("4.16 find -delete of a start point outside every protected path is allowed", () => {
    expect(classify("find src -name '*.tmp' -delete")).toEqual(ALLOW);
  });

  it("4.16 xargs of a write-capable command gives at least ask", () => {
    expect(classify("find test -name '*.ts' | xargs rm")).toEqual(ask("xargs rm"));
  });

  it("4.16 xargs of a command that is not write-capable is allowed", () => {
    expect(classify("find test -name '*.ts' | xargs grep x")).toEqual(ALLOW);
  });

  it("4.16 an explicit argument of xargs that is a Locked_File is denied", () => {
    expect(classify("ls | xargs -I{} cp {} test/a.test.ts")).toEqual(locked("test/a.test.ts"));
  });
});

describe("copies and moves into a folder", () => {
  it("4.17 cp into an existing folder with a trailing / targets the folder plus the base name", () => {
    expect(classify("cp new.test.ts test/")).toEqual(ALLOW);
    expect(classify("cp elsewhere/a.test.ts test/")).toEqual(locked("test/a.test.ts"));
  });

  it("4.17 cp into an existing folder without a trailing / targets the folder plus the base name", () => {
    expect(classify("cp new.test.ts test")).toEqual(ALLOW);
    expect(classify("cp elsewhere/b.test.ts test")).toEqual(locked("test/b.test.ts"));
  });

  it("4.17 cp -t and --target-directory target the folder plus each base name", () => {
    expect(classify("cp -t test new.test.ts")).toEqual(ALLOW);
    expect(classify("cp -t test x/a.test.ts")).toEqual(locked("test/a.test.ts"));
    expect(classify("cp --target-directory=test x/b.test.ts")).toEqual(locked("test/b.test.ts"));
  });

  it("4.17 mv into a folder checks every source as well", () => {
    expect(classify("mv new.test.ts test/")).toEqual(ALLOW);
    expect(classify("mv test/a.test.ts other/")).toEqual(locked("test/a.test.ts"));
    expect(classify("mv x/b.test.ts test/")).toEqual(locked("test/b.test.ts"));
  });

  it("4.17 a folder that the shell resolved through a link counts as a folder", () => {
    const linked: CommandView = {
      ...view,
      resolved: new Map([
        ["/proj/t", "/proj/test"],
        ["/proj/t/a.test.ts", "/proj/test/a.test.ts"],
      ]),
    };
    expect(classifyCommand("cp x/a.test.ts t", "/proj", linked)).toEqual(locked("test/a.test.ts"));
  });
});

describe("the last argument", () => {
  it("4.8 cp looks only at its last argument", () => {
    expect(classify("cp test/a.test.ts test/new.test.ts")).toEqual(ALLOW);
  });

  it("4.8 mv checks every argument", () => {
    expect(classify("mv test/a.test.ts test/new.test.ts")).toEqual(locked("test/a.test.ts"));
  });
});

describe("the order of verdicts", () => {
  it("4.13 a deny wins over an ask", () => {
    expect(classify("rm -rf test && rm test/a.test.ts")).toEqual(locked("test/a.test.ts"));
  });

  it("4.13 among denies the lock folder, the refresh and own files come before locked files", () => {
    expect(classify("rm test/a.test.ts .trickortest")).toEqual(lockFolder(".trickortest"));
    expect(classify("rm test/a.test.ts && npm run lock:refresh")).toEqual(REFRESH);
    expect(classify("rm test/b.test.ts trickortest.lock.json")).toEqual(
      own("trickortest.lock.json"),
    );
    expect(classify("rm test/b.test.ts test/a.test.ts")).toEqual(locked("test/a.test.ts"));
  });
});

describe("commands that name no protected path", () => {
  it.each([
    ["git stash"],
    ["git reset --hard"],
    ["git apply x.patch"],
    [`node -e "require('fs').writeFileSync('test/a.test.ts', '')"`],
    ["python3 -c \"open('test/a.test.ts', 'w')\""],
  ])("4.3 %s is allowed", (command) => {
    expect(classify(command)).toEqual(ALLOW);
  });
});

describe("relative paths", () => {
  it("4.5 a relative target resolves against the base that the caller gives", () => {
    expect(classify("rm a.test.ts", "/proj/test")).toEqual(locked("test/a.test.ts"));
    expect(classify("rm a.test.ts", "/proj")).toEqual(ALLOW);
  });
});

describe("commands that are not understood", () => {
  it.each([[undefined], [null], [3], [["rm", "x"]]])(
    "4.12 a command that is missing or not a string (%j) is not understood",
    (command) => {
      expect(classify(command)).toEqual({ kind: "not-understood" });
    },
  );
});

describe("targetWords", () => {
  it("4.5 lists each path that the classification looks up, joined to its base", () => {
    const paths = targetWords("rm a.test.ts > out.txt; cd test && cp x.ts other/", "/proj").map(
      (t) => t.path,
    );
    expect([...paths].sort()).toEqual([
      "/proj/a.test.ts",
      "/proj/out.txt",
      "/proj/test/other",
      "/proj/test/other/x.ts",
    ]);
  });

  it("4.12 lists no dynamic word and no word after a cd that cannot be followed", () => {
    expect(targetWords('rm "$X"; cd "$D" && rm y', "/proj")).toEqual([]);
  });

  it("4.12 lists nothing for a command that is not a string", () => {
    expect(targetWords(undefined, "/proj")).toEqual([]);
  });
});
