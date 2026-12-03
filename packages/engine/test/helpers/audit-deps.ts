// Fake dependencies for runAudit and runCli, in memory, built like those of the committed CLI
// tests. A test of the mcp-server spec imports this helper and never edits it.
import type { SuiteError, SuiteResult } from "../../src/adapters/vitest-suite-runner.js";
import type { CliDeps } from "../../src/cli/main.js";
import { err, ok, type Result } from "../../src/core/result.js";
import type { RunMetadata } from "../../src/core/types.js";

export const AUDIT_CWD = "/proj";
export const AUDIT_ROOT = "/proj/app";

export const AUDIT_REQUIREMENTS = `# Requirements
### Requirement 1: Pricing
#### Acceptance Criteria
1. THE Cart SHALL compare below ten.
2. THE Cart SHALL say something else.
`;

export const AUDIT_MUTANT = JSON.stringify({
  id: "oath-1.1-boundary",
  requirement: "1.1",
  file: "src/f.ts",
  original: "a < 10",
  mutated: "a <= 10",
  why: "boundary",
  witness: { from: "src/f.ts", export: "f", args: [10], expected: false },
});

export const AUDIT_SOURCE = "export const f = (a: number) => a < 10;\n";

export const auditMetadata: RunMetadata = {
  gitCommit: "abc",
  seed: 0,
  engineVersion: "0.0.0",
  nodeVersion: "v26",
  strykerVersion: "10.1.1",
  vitestVersion: "5.1.0",
  typescriptVersion: "7.0.2",
  timestamp: "2026-01-01T00:00:00.000Z",
};

export const passingSuite: SuiteResult = {
  durationMs: 10,
  files: [{ path: "test/a.test.ts", tests: [{ name: "a", status: "passed", startLine: 1 }] }],
};

export interface AuditSetup {
  readonly files?: Record<string, string>;
  readonly baseline?: Result<SuiteResult, SuiteError>;
  readonly mutantSuite?: SuiteResult;
  readonly strykerError?: string;
  readonly sandboxError?: string;
  readonly writeError?: string;
}

export const auditHarness = (setup: AuditSetup = {}) => {
  const files = new Map<string, string>(
    Object.entries(
      setup.files ?? {
        [`${AUDIT_ROOT}/.kiro/specs/demo/requirements.md`]: AUDIT_REQUIREMENTS,
        [`${AUDIT_ROOT}/mutants/demo/oath-1.1-boundary.json`]: AUDIT_MUTANT,
        [`${AUDIT_ROOT}/src/f.ts`]: AUDIT_SOURCE,
      },
    ),
  );
  const out: string[] = [];
  const errOut: string[] = [];
  let suiteCalls = 0;
  const isDir = (path: string): boolean => [...files.keys()].some((f) => f.startsWith(`${path}/`));
  const deps: CliDeps = {
    cwd: AUDIT_CWD,
    stdout: (text) => out.push(text),
    stderr: (text) => errOut.push(text),
    fs: {
      async readFile(path) {
        const original = path.replace(/\/\.trickortest\/sandboxes\/[^/]+/, "");
        const text = files.get(path) ?? files.get(original);
        return text === undefined ? err(`ENOENT ${path}`) : ok(text);
      },
      async exists(path) {
        return files.has(path) || isDir(path);
      },
      async listDir(path) {
        if (!isDir(path)) return err("ENOENT");
        const names = new Set<string>();
        for (const f of files.keys()) {
          if (f.startsWith(`${path}/`)) names.add(f.slice(path.length + 1).split("/")[0] as string);
        }
        return ok([...names]);
      },
      async writeFile(path, content) {
        if (setup.writeError !== undefined && path.endsWith("verdict.json")) {
          return err(setup.writeError);
        }
        files.set(path, content);
        return ok(undefined);
      },
    },
    suite: {
      async run() {
        suiteCalls += 1;
        if (suiteCalls === 1) return setup.baseline ?? ok(passingSuite);
        return ok(setup.mutantSuite ?? passingSuite);
      },
    },
    mechanical: {
      async run() {
        if (setup.strykerError !== undefined) return err(setup.strykerError);
        return ok({ mutants: [], testFiles: {}, ignoreStaticRetried: false });
      },
    },
    git: {
      async diff() {
        return ok("");
      },
    },
    sandbox: () => ({
      async create(_root, id) {
        if (setup.sandboxError !== undefined) return err(setup.sandboxError);
        return ok({ root: `${AUDIT_ROOT}/.trickortest/sandboxes/${id}` });
      },
      async destroy() {
        return ok(undefined);
      },
    }),
    typecheck: {
      async run() {
        return ok(undefined);
      },
    },
    witness: {
      async run(root, witnesses) {
        const pristine = root.endsWith("/pristine");
        return ok(
          Object.fromEntries(
            witnesses.map((w) => [w.id, ok({ kind: "value" as const, value: !pristine })]),
          ),
        );
      },
    },
    metadata: async () => auditMetadata,
  };
  return { deps, files, out: () => out.join(""), errOut: () => errOut.join("") };
};
