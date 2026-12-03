// One audit as a function with a structured result (mcp-server Requirement 15.3). `runCli` prints
// its result; the Audit_Child of the MCP server prints it as JSON.
import { relative, resolve } from "node:path";
import type { SuiteResult } from "../adapters/vitest-suite-runner.js";
import { type BaselineFailure, baselineFailures } from "../core/baseline-failures.js";
import type { CoverageSummary } from "../core/coverage.js";
import { err, ok, type Result } from "../core/result.js";
import { scopeOf } from "../core/run-scope.js";
import type { RunScope } from "../core/types.js";
import type { CliDeps } from "./main.js";
import {
  type LoadStageError,
  loadProject,
  type MechanicalStageError,
  type ReportStageError,
  runBaselineAndMechanical,
  runSpecMutants,
  type SpecMutantStageError,
  writeReports,
} from "./orchestrate.js";
import { installShutdown } from "./shutdown.js";

export interface AuditOptions {
  readonly project: string;
  readonly spec?: string;
  readonly since?: string;
  /** Absent means `full` (9.17). */
  readonly scope?: RunScope;
  /** The output folder, resolved against `deps.cwd`; set only by `measure`. */
  readonly output?: string;
}

export interface AuditSuccess {
  readonly reportPath: string;
  readonly verdictPath: string;
  readonly historyPath: string;
  readonly coverage: CoverageSummary;
  readonly scope: RunScope;
  readonly unmatchedKillingTests?: number;
  readonly unrunTestFiles?: { count: number; paths: string[] };
}

export type AuditFailure =
  | { readonly kind: "root"; readonly message: string }
  | { readonly kind: "load"; readonly errors: readonly LoadStageError[] }
  | {
      readonly kind: "mechanical";
      readonly error: MechanicalStageError;
      /** Present on `baseline-failed`: each failing test with its message (mcp-server 8.1). */
      readonly failures?: readonly BaselineFailure[];
    }
  | { readonly kind: "spec"; readonly error: SpecMutantStageError }
  | { readonly kind: "report"; readonly error: ReportStageError }
  | { readonly kind: "crash"; readonly message: string };

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const formatLoadError = (error: LoadStageError): string => {
  const where = error.line === undefined ? error.filePath : `${error.filePath}:${error.line}`;
  const field = error.field === undefined ? "" : ` (${error.field})`;
  return `${where}${field}: ${error.message}`;
};

const formatMechanicalError = (error: MechanicalStageError): string => {
  switch (error.kind) {
    case "baseline-failed":
      return `The baseline run has failing tests:\n${error.failingTests.map((t) => `  ${t}`).join("\n")}`;
    case "baseline-error":
      return `The baseline run failed: ${error.message}`;
    case "git-error":
      return `Git error: ${error.message}`;
    case "stryker-error":
      return `StrykerJS error: ${error.message}`;
  }
};

const formatSpecError = (error: SpecMutantStageError): string => {
  const mutant = "mutant" in error && error.mutant !== undefined ? ` (${error.mutant})` : "";
  return `Spec mutant run failed${mutant}: ${error.message}`;
};

/** The text that the command-line interface prints for a failure, without the final line feed. */
export const formatAuditFailure = (failure: AuditFailure): string => {
  switch (failure.kind) {
    case "root":
    case "crash":
      return failure.message;
    case "load":
      return failure.errors.map(formatLoadError).join("\n");
    case "mechanical":
      return formatMechanicalError(failure.error);
    case "spec":
      return formatSpecError(failure.error);
    case "report":
      return failure.error.message;
  }
};

/** Keeps the first result of the suite adapter: the Baseline_Run. */
const recordFirst = (suite: CliDeps["suite"]) => {
  let first: SuiteResult | undefined;
  return {
    suite: {
      async run(...args: Parameters<CliDeps["suite"]["run"]>) {
        const result = await suite.run(...args);
        if (first === undefined && result.ok) first = result.value;
        return result;
      },
    } satisfies CliDeps["suite"],
    first: () => first,
  };
};

/** Runs one audit: the body of `trick-or-test run`, without printing (Requirements 9.1 to 9.10). */
export async function runAudit(
  options: AuditOptions,
  deps: CliDeps,
): Promise<Result<AuditSuccess, AuditFailure>> {
  try {
    // 9.26, 9.27: the root is resolved through symbolic links once; every stage gets the real root.
    const given = options.project;
    let realRoot: string;
    try {
      const absolute = resolve(deps.cwd, given);
      realRoot = deps.realpath === undefined ? absolute : await deps.realpath(absolute);
    } catch (error) {
      return err({
        kind: "root",
        message: `Cannot resolve the project root ${given}: ${messageOf(error)}`,
      });
    }
    const run = { ...options, project: realRoot };

    // Before any adapter runs, so no child can start without the handlers in place (9.15).
    if (deps.shutdown !== undefined) {
      const removeLeftovers = deps.removeLeftovers;
      installShutdown({
        process: deps.shutdown.process,
        runner: deps.shutdown.runner,
        removeLeftoverSandboxes: async (root) => removeLeftovers?.(root),
        projectRoot: run.project,
      });
    }

    const loaded = await loadProject(run, {
      fs: deps.fs,
      ...(deps.removeLeftovers === undefined
        ? {}
        : { sandbox: { removeLeftovers: deps.removeLeftovers } }),
    });
    if (!loaded.ok) return err({ kind: "load", errors: loaded.error });
    const project =
      run.output !== undefined
        ? {
            ...loaded.value,
            config: { ...loaded.value.config, outputDir: resolve(deps.cwd, run.output) },
          }
        : loaded.value;

    const metadata = await deps.metadata(run.project);

    const recorded = recordFirst(deps.suite);
    const mechanical = await runBaselineAndMechanical(
      run,
      project,
      { typescriptVersion: metadata.typescriptVersion, vitestVersion: metadata.vitestVersion },
      { fs: deps.fs, suite: recorded.suite, mechanical: deps.mechanical, git: deps.git },
    );
    if (!mechanical.ok) {
      const baseline = recorded.first();
      return err(
        mechanical.error.kind === "baseline-failed" && baseline !== undefined
          ? { kind: "mechanical", error: mechanical.error, failures: baselineFailures(baseline) }
          : { kind: "mechanical", error: mechanical.error },
      );
    }

    const relativeOutput = relative(run.project, project.config.outputDir);
    const specMutants = await runSpecMutants(
      run,
      project,
      project.specs.flatMap((s) => s.mutants.map((m) => m.mutant)),
      { baselineMs: mechanical.value.baselineMs },
      {
        fs: deps.fs,
        sandbox: deps.sandbox(relativeOutput.startsWith("..") ? "" : relativeOutput),
        typecheck: deps.typecheck,
        witness: deps.witness,
        suite: deps.suite,
      },
    );
    if (!specMutants.ok) return err({ kind: "spec", error: specMutants.error });

    const written = await writeReports(
      run,
      project,
      {
        mechanical: mechanical.value.mutants,
        specMutants: specMutants.value,
        ignoreStaticRetried: mechanical.value.ignoreStaticRetried,
        metadata,
        baselineTests: mechanical.value.baselineTests,
        baselineSources: mechanical.value.baselineSources,
        ...(mechanical.value.unmatchedKillingTests === undefined
          ? {}
          : { unmatchedKillingTests: mechanical.value.unmatchedKillingTests }),
      },
      { fs: deps.fs },
    );
    if (!written.ok) return err({ kind: "report", error: written.error });

    return ok({
      reportPath: written.value.reportPath,
      verdictPath: written.value.verdictPath,
      historyPath: written.value.historyPath,
      coverage: written.value.coverage,
      scope: scopeOf(run),
      ...(mechanical.value.unmatchedKillingTests === undefined
        ? {}
        : { unmatchedKillingTests: mechanical.value.unmatchedKillingTests }),
      ...(mechanical.value.unrunTestFiles === undefined
        ? {}
        : { unrunTestFiles: mechanical.value.unrunTestFiles }),
    });
  } catch (error) {
    return err({ kind: "crash", message: messageOf(error) });
  }
}
