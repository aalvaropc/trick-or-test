// A Decoy_Project for the tests of the MCP server (mcp-server spec), in a temporary folder of the
// operating system. The folder `root` plays the Server_Root and the Lock_Root; the Target_Project is
// `root/app`. Written complete by task 2.2; later tasks import it and never edit it.
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const DECOY_SPEC = "demo";
export const DECOY_PROJECT = "app";

/** The repository's node_modules, which a real Audit needs for Vitest and tsc. */
export const REPO_NODE_MODULES = fileURLToPath(
  new URL("../../../../node_modules", import.meta.url),
);

export const DECOY_REQUIREMENTS = `# Requirements

## Requirements

### Requirement 1: Boundary

#### Acceptance Criteria

1. THE function f SHALL return true for every number below ten.
2. THE function f SHALL return false for ten.

### Requirement 8: Last

#### Acceptance Criteria

1. THE function f SHALL exist.
5. THE function f SHALL be exported.
`;

export const DECOY_SOURCE = "export const f = (a: number): boolean => a < 10;\n";

export const DECOY_TEST = `import { expect, it } from "vitest";
import { f } from "../src/f";

it("1.1 nine is below ten", () => {
  expect(f(9)).toBe(true);
});
`;

export const DECOY_MUTANT = {
  id: "oath-1.2-ten-included",
  requirement: "1.2",
  file: "src/f.ts",
  original: "a < 10",
  mutated: "a <= 10",
  why: "Ten counts as below ten.",
  witness: { from: "src/f.ts", export: "f", args: [10], expected: false },
};

export const DECOY_PACKAGE_JSON = `${JSON.stringify(
  { name: "decoy-app", private: true, type: "module", scripts: { test: "vitest run" } },
  null,
  2,
)}\n`;

const TSCONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "Bundler",
      strict: true,
      noEmit: true,
      skipLibCheck: true,
    },
    include: ["src", "test"],
  },
  null,
  2,
)}\n`;

const sha256 = (data: string | Buffer): string => createHash("sha256").update(data).digest("hex");

export interface DecoyOptions {
  /** Writes a Lock_Config and a Manifest that lock `test/a.test.ts` and `scripts.test`. */
  readonly lock?: boolean;
  /** Links the repository's node_modules into the root, for a real Audit. */
  readonly nodeModules?: boolean;
  /** Extra files of the Target_Project, by path relative to it. */
  readonly files?: Readonly<Record<string, string>>;
}

export interface McpDecoy {
  /** The Server_Root and the Lock_Root. */
  readonly root: string;
  /** The Target_Project, `root/app`. */
  readonly project: string;
  /** The output folder of the Target_Project, `app/reports`. */
  readonly outputDir: string;
  /** Writes a file of the Target_Project. */
  write(relative: string, content: string): void;
  /** Writes the Run_Files of the Target_Project from objects; a string is written as it is. */
  writeRunFiles(files: {
    readonly verdict?: unknown;
    readonly report?: unknown;
    readonly history?: string;
  }): void;
  /** Sets the modification time of a file of the Target_Project, in milliseconds. */
  touch(relative: string, timeMs: number): void;
  remove(): void;
}

export const createMcpDecoy = (options: DecoyOptions = {}): McpDecoy => {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "trickortest-mcp-")));
  const project = join(root, DECOY_PROJECT);
  const write = (relative: string, content: string): void => {
    const path = join(project, relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  };

  write("package.json", DECOY_PACKAGE_JSON);
  write("tsconfig.json", TSCONFIG);
  write(`.kiro/specs/${DECOY_SPEC}/requirements.md`, DECOY_REQUIREMENTS);
  write("src/f.ts", DECOY_SOURCE);
  write("test/a.test.ts", DECOY_TEST);
  write(
    `mutants/${DECOY_SPEC}/${DECOY_MUTANT.id}.json`,
    `${JSON.stringify(DECOY_MUTANT, null, 2)}\n`,
  );
  for (const [relative, content] of Object.entries(options.files ?? {})) write(relative, content);

  if (options.lock === true) {
    writeFileSync(
      join(root, "trickortest.lock.json"),
      `${JSON.stringify({ schemaVersion: 1, projects: [{ path: DECOY_PROJECT }] }, null, 2)}\n`,
    );
    const manifest = {
      schemaVersion: 1,
      entries: {
        [`${DECOY_PROJECT}/package.json#scripts.test`]: sha256("vitest run"),
        [`${DECOY_PROJECT}/test/a.test.ts`]: sha256(DECOY_TEST),
      },
    };
    writeFileSync(
      join(root, "trickortest.manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
  }
  if (options.nodeModules === true) symlinkSync(REPO_NODE_MODULES, join(root, "node_modules"));

  const outputDir = join(project, "reports");
  return {
    root,
    project,
    outputDir,
    write,
    writeRunFiles(files) {
      mkdirSync(outputDir, { recursive: true });
      const text = (value: unknown): string =>
        typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`;
      if (files.report !== undefined) {
        writeFileSync(join(outputDir, "mutation-report.json"), text(files.report));
      }
      if (files.verdict !== undefined)
        writeFileSync(join(outputDir, "verdict.json"), text(files.verdict));
      if (files.history !== undefined)
        writeFileSync(join(outputDir, "history.jsonl"), files.history);
    },
    touch(relative, timeMs) {
      const seconds = timeMs / 1000;
      utimesSync(join(project, relative), seconds, seconds);
    },
    remove() {
      rmSync(root, { recursive: true, force: true });
    },
  };
};
